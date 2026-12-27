#!/usr/bin/env python3
"""Audio beat-grid, multi-band drum hit, and RMS energy analyzer.

Decodes any audio/video file via ffmpeg into mono float32 PCM and uses NumPy +
SciPy (no librosa required) to compute:
  - Kick (40-160 Hz), Snare (150-500 Hz + 1-3 kHz), and Hi-hat (6-14 kHz)
    onset envelopes
  - Tempo estimation with 0.5x / 1x / 2x octave disambiguation scored against
    kick/snare transient alignment
  - Least-squares uniform beat grid fit (t_i = t0 + i * T) with residual stats
  - RMS energy curve, section boundaries, and top slam beat timestamps

Usage:
  python3 scripts/analyze-beats.py <audio_path> [-o beat_data.json] [--bpm-hint 128]
"""

import argparse
import json
import math
import subprocess
import sys
from pathlib import Path

import numpy as np
from scipy.signal import butter, find_peaks, sosfiltfilt


SAMPLE_RATE = 22050
HOP = 256  # ~11.6 ms frame resolution


def decode_mono_pcm(path: Path, sr: int = SAMPLE_RATE) -> np.ndarray:
    cmd = [
        "ffmpeg",
        "-hide_banner",
        "-loglevel",
        "error",
        "-i",
        str(path),
        "-vn",
        "-ac",
        "1",
        "-ar",
        str(sr),
        "-f",
        "f32le",
        "pipe:1",
    ]
    proc = subprocess.run(cmd, capture_output=True, check=False)
    if proc.returncode != 0 or not proc.stdout:
        stderr = proc.stderr.decode("utf-8", errors="replace").strip()
        raise RuntimeError(f"ffmpeg failed to decode audio {path}: {stderr}")
    audio = np.frombuffer(proc.stdout, dtype=np.float32).copy()
    peak = float(np.max(np.abs(audio))) if audio.size else 0.0
    if peak > 1e-6:
        audio /= peak
    return audio


def band_envelope(audio: np.ndarray, sr: int, lo: float, hi: float, hop: int = HOP) -> np.ndarray:
    nyq = sr * 0.5
    low = max(1e-4, min(0.98, lo / nyq))
    high = max(low + 1e-4, min(0.99, hi / nyq))
    sos = butter(4, [low, high], btype="band", output="sos")
    filtered = sosfiltfilt(sos, audio)
    n_frames = max(1, len(filtered) // hop)
    framed = filtered[: n_frames * hop].reshape(n_frames, hop)
    rms = np.sqrt(np.mean(framed * framed, axis=1) + 1e-12)
    # Half-wave rectified log-energy flux (onset strength)
    log_e = np.log1p(rms * 25.0)
    onset = np.maximum(0.0, np.diff(log_e, prepend=log_e[0]))
    if onset.max() > 1e-9:
        onset = onset / float(onset.max())
    return onset


def rms_curve(audio: np.ndarray, sr: int, step_sec: float = 0.25) -> list[dict]:
    win = max(1, int(sr * step_sec))
    n = max(1, len(audio) // win)
    framed = audio[: n * win].reshape(n, win)
    vals = np.sqrt(np.mean(framed * framed, axis=1) + 1e-12)
    vmax = float(np.percentile(vals, 98)) if vals.size else 1.0
    vmax = max(vmax, 1e-6)
    return [
        {"t": round(i * step_sec, 3), "v": round(min(1.0, float(vals[i]) / vmax), 4)}
        for i in range(n)
    ]


def estimate_tempo_candidates(env: np.ndarray, fps_env: float, bpm_hint: float | None = None) -> list[float]:
    if bpm_hint and 45 <= bpm_hint <= 220:
        return [bpm_hint]
    x = env - np.mean(env)
    if np.allclose(x, 0):
        return [120.0]
    n = 1 << (len(x) * 2 - 1).bit_length()
    spec = np.fft.rfft(x, n=n)
    ac = np.fft.irfft(spec * np.conj(spec), n=n)[: len(x)]
    if ac[0] > 0:
        ac /= ac[0]

    min_lag = max(1, int(round(fps_env * 60.0 / 180.0)))
    max_lag = min(len(ac) - 1, int(round(fps_env * 60.0 / 68.0)))
    if max_lag <= min_lag:
        return [120.0]

    window = ac[min_lag : max_lag + 1].copy()
    # Gentle prior favoring typical video BGM tempos around 115 BPM
    lags = np.arange(min_lag, max_lag + 1, dtype=np.float64)
    bpms = 60.0 * fps_env / lags
    prior = np.exp(-0.5 * ((np.log2(bpms / 118.0)) / 0.45) ** 2)
    scored = window * (0.65 + 0.35 * prior)

    best_idx = int(np.argmax(scored))
    base_bpm = float(bpms[best_idx])
    candidates = []
    for mult in (0.5, 1.0, 2.0):
        c = base_bpm * mult
        if 70.0 <= c <= 175.0:
            candidates.append(c)
    return candidates or [max(70.0, min(175.0, base_bpm))]


def fit_grid(kick_env: np.ndarray, combined_env: np.ndarray, times: np.ndarray, bpm: float) -> dict:
    T = 60.0 / bpm
    fps_env = 1.0 / (times[1] - times[0]) if len(times) > 1 else SAMPLE_RATE / HOP
    duration = float(times[-1]) if len(times) else 0.0

    # Grid-search phase t0 in [0, T) to maximize kick+onset energy at integer beats
    n_phase = 64
    best_phase = 0.0
    best_score = -1.0
    n_beats_est = max(1, int(duration / T))
    k_idx_base = np.arange(n_beats_est)
    for p in range(n_phase):
        t0 = (p / n_phase) * T
        bt = t0 + k_idx_base * T
        bt = bt[bt < duration]
        if bt.size == 0:
            continue
        idx = np.clip(np.round(bt * fps_env).astype(int), 0, len(times) - 1)
        # Weight kick heavily on integer beats; penalize strong half-beat kicks (double/half check)
        half_idx = np.clip(np.round((bt + 0.5 * T) * fps_env).astype(int), 0, len(times) - 1)
        score = float(np.mean(kick_env[idx] * 1.4 + combined_env[idx]) - 0.35 * np.mean(kick_env[half_idx]))
        if score > best_score:
            best_score = score
            best_phase = t0

    # Refine beat times by snapping each grid point to local onset peak within +/- 18% of T
    raw_beats = np.arange(best_phase, duration, T)
    snapped = []
    snapped_indices = []
    radius = max(1, int(round(0.18 * T * fps_env)))
    for i, bt in enumerate(raw_beats):
        center = int(round(bt * fps_env))
        lo = max(0, center - radius)
        hi = min(len(times), center + radius + 1)
        seg = combined_env[lo:hi]
        if seg.size == 0:
            continue
        peak_offset = int(np.argmax(seg))
        if float(seg[peak_offset]) >= 0.12:
            snapped.append(float(times[lo + peak_offset]))
            snapped_indices.append(i)

    # Least-squares uniform grid fit t_i = t0 + i * T_fit
    if len(snapped) >= 4:
        idx_arr = np.array(snapped_indices, dtype=np.float64)
        t_arr = np.array(snapped, dtype=np.float64)
        A = np.vstack([idx_arr, np.ones_like(idx_arr)]).T
        (T_fit, t0_fit), *_ = np.linalg.lstsq(A, t_arr, rcond=None)
        if 60.0 / 185.0 <= T_fit <= 60.0 / 65.0:
            T = float(T_fit)
            t0 = float(t0_fit)
            while t0 < 0:
                t0 += T
            while t0 >= T:
                t0 -= T
            residuals_ms = np.abs(t_arr - (t0_fit + idx_arr * T_fit)) * 1000.0
            mean_abs_ms = float(np.mean(residuals_ms))
        else:
            t0 = best_phase
            mean_abs_ms = 25.0
    else:
        t0 = best_phase
        mean_abs_ms = 25.0

    beats = [round(float(t0 + k * T), 4) for k in range(int((duration - t0) / T) + 1) if t0 + k * T <= duration]
    match_ratio = len(snapped) / max(1, len(raw_beats))
    # Composite score preferring high match, high downbeat contrast, and reasonable tempo (90-142 BPM)
    fitted_bpm = 60.0 / T
    tempo_comfort = math.exp(-0.5 * ((fitted_bpm - 118.0) / 34.0) ** 2)
    total_score = best_score * 0.55 + match_ratio * 0.35 + tempo_comfort * 0.10 - min(0.2, mean_abs_ms / 150.0)
    return {
        "bpm": round(fitted_bpm, 2),
        "t0": round(t0, 4),
        "T": round(T, 5),
        "meanAbsMs": round(mean_abs_ms, 2),
        "matchRatio": round(match_ratio, 3),
        "score": round(total_score, 4),
        "beats": beats,
    }


def detect_hits(kick_env: np.ndarray, snare_env: np.ndarray, hihat_env: np.ndarray, times: np.ndarray, T: float) -> list[dict]:
    fps_env = 1.0 / (times[1] - times[0]) if len(times) > 1 else SAMPLE_RATE / HOP
    min_dist = max(2, int(round(0.22 * T * fps_env)))
    hits = []
    for kind, env, thresh in (
        ("kick", kick_env, 0.30),
        ("snare", snare_env, 0.32),
        ("hihat", hihat_env, 0.38),
    ):
        peaks, props = find_peaks(env, height=thresh, distance=min_dist, prominence=0.10)
        for p, h in zip(peaks, props["peak_heights"]):
            hits.append({"t": round(float(times[p]), 4), "s": round(float(h), 3), "k": kind})
    hits.sort(key=lambda item: item["t"])
    return hits


def select_top_slams(beats: list[float], kick_env: np.ndarray, times: np.ndarray, min_gap_beats: int = 8) -> list[float]:
    if not beats or len(times) < 2:
        return []
    fps_env = 1.0 / (times[1] - times[0])
    scored = []
    for i, bt in enumerate(beats):
        if i < 2 or i > len(beats) - 2:
            continue
        idx = min(len(kick_env) - 1, max(0, int(round(bt * fps_env))))
        # Prefer strong kicks near 4-beat bar boundaries
        bar_bonus = 1.18 if (i % 4 == 0) else 1.0
        local_peak = float(np.max(kick_env[max(0, idx - 2) : min(len(kick_env), idx + 3)]))
        scored.append((local_peak * bar_bonus, i, bt))
    scored.sort(reverse=True)
    chosen_indices: list[int] = []
    chosen_times: list[float] = []
    max_slams = max(2, min(8, len(beats) // 12))
    for _, idx, bt in scored:
        if all(abs(idx - prev) >= min_gap_beats for prev in chosen_indices):
            chosen_indices.append(idx)
            chosen_times.append(round(bt, 4))
            if len(chosen_times) >= max_slams:
                break
    chosen_times.sort()
    return chosen_times


def segment_sections(rms: list[dict], duration: float) -> list[dict]:
    if not rms or duration <= 0:
        return [{"label": "main", "startSec": 0.0, "endSec": round(duration, 3), "energy": 0.5}]
    # Partition into ~4-6 musical energy regions (intro / build / peak / breakdown / outro)
    n_bins = max(3, min(6, int(round(duration / 8.0))))
    step = duration / n_bins
    sections = []
    vals = []
    for i in range(n_bins):
        s = i * step
        e = duration if i == n_bins - 1 else (i + 1) * step
        bucket = [p["v"] for p in rms if s <= p["t"] < e]
        energy = float(np.mean(bucket)) if bucket else 0.5
        vals.append(energy)
        sections.append({"label": "body", "startSec": round(s, 3), "endSec": round(e, 3), "energy": round(energy, 3)})
    median_e = float(np.median(vals))
    max_idx = int(np.argmax(vals))
    for i, sec in enumerate(sections):
        if i == 0:
            sec["label"] = "intro"
        elif i == len(sections) - 1:
            sec["label"] = "outro"
        elif i == max_idx:
            sec["label"] = "drop"
        elif sec["energy"] < median_e * 0.82:
            sec["label"] = "breakdown"
        else:
            sec["label"] = "build"
    return sections


def analyze_audio(audio_path: Path, bpm_hint: float | None = None) -> dict:
    audio = decode_mono_pcm(audio_path)
    duration = len(audio) / SAMPLE_RATE
    kick_env = band_envelope(audio, SAMPLE_RATE, 40, 160)
    snare_body = band_envelope(audio, SAMPLE_RATE, 150, 500)
    snare_snap = band_envelope(audio, SAMPLE_RATE, 1000, 3000)
    snare_env = np.sqrt(snare_body * snare_snap)
    if snare_env.max() > 1e-9:
        snare_env /= float(snare_env.max())
    hihat_env = band_envelope(audio, SAMPLE_RATE, 6000, 10500)
    combined = 0.55 * kick_env + 0.35 * snare_env + 0.10 * hihat_env
    if combined.max() > 1e-9:
        combined /= float(combined.max())

    times = np.arange(len(combined), dtype=np.float64) * (HOP / SAMPLE_RATE)
    fps_env = SAMPLE_RATE / HOP

    candidates = estimate_tempo_candidates(combined, fps_env, bpm_hint=bpm_hint)
    grids = [fit_grid(kick_env, combined, times, bpm) for bpm in candidates]
    winner = max(grids, key=lambda g: g["score"])

    hits = detect_hits(kick_env, snare_env, hihat_env, times, winner["T"])
    top_slams = select_top_slams(winner["beats"], kick_env, times)
    rms = rms_curve(audio, SAMPLE_RATE)
    sections = segment_sections(rms, duration)

    return {
        "source": str(audio_path),
        "bpm": winner["bpm"],
        "t0": winner["t0"],
        "T": winner["T"],
        "meanAbsResidualMs": winner["meanAbsMs"],
        "matchRatio": winner["matchRatio"],
        "duration": round(duration, 4),
        "beats": winner["beats"],
        "topSlams": top_slams,
        "hits": hits,
        "rms": rms,
        "sections": sections,
        "candidates": [
            {k: g[k] for k in ("bpm", "t0", "T", "meanAbsMs", "matchRatio", "score")}
            for g in grids
        ],
    }


def main():
    parser = argparse.ArgumentParser(description="Analyze audio BPM, beat grid, drum hits, and RMS energy.")
    parser.add_argument("audio", type=Path, help="Input audio or video file")
    parser.add_argument("-o", "--output", type=Path, help="Write beat_data.json to this file")
    parser.add_argument("--bpm-hint", type=float, default=None, help="Optional BPM hint")
    args = parser.parse_args()

    result = analyze_audio(args.audio, bpm_hint=args.bpm_hint)
    payload = json.dumps(result, ensure_ascii=False, indent=2) + "\n"
    if args.output:
        args.output.parent.mkdir(parents=True, exist_ok=True)
        args.output.write_text(payload, encoding="utf-8")
        print(
            f"Analyzed {args.audio.name}: BPM={result['bpm']} t0={result['t0']}s "
            f"beats={len(result['beats'])} slams={len(result['topSlams'])} "
            f"residual={result['meanAbsResidualMs']}ms -> {args.output}"
        )
    else:
        sys.stdout.write(payload)


if __name__ == "__main__":
    main()
