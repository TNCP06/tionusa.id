"use client";

import React, { useCallback, useEffect, useState } from "react";
import type { VisitorAnalyticsResponse } from "@/lib/visitor-analytics";
import type { BotCategory } from "@/lib/visitor";

const BOT_CAT_META: Record<BotCategory, { label: string; color: string }> = {
  search: { label: "Search", color: "#2563eb" },
  ai: { label: "AI", color: "#9333ea" },
  social: { label: "Preview", color: "#0891b2" },
  scanner: { label: "Scanner/DC", color: "#d97706" },
  other: { label: "Lainnya", color: "#64748b" },
};

const MONTHS_ID = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
const DAYS_ID = ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"];

function formatDateId(dateStr: string, todayDate?: string): string {
  const [y, m, d] = dateStr.split("-").map(Number);
  if (!y || !m || !d) return dateStr;
  const dt = new Date(Date.UTC(y, m - 1, d));
  const label = `${DAYS_ID[dt.getUTCDay()]}, ${d} ${MONTHS_ID[m - 1]} ${y}`;
  if (todayDate && dateStr === todayDate) return `${label} (Hari ini)`;
  if (todayDate && dateStr === shiftDate(todayDate, -1)) return `${label} (Kemarin)`;
  return label;
}

function formatShortDate(dateStr: string): string {
  const [, m, d] = dateStr.split("-").map(Number);
  if (!m || !d) return dateStr;
  return `${d} ${MONTHS_ID[m - 1]}`;
}

function shiftDate(dateStr: string, delta: number): string {
  const [y, m, d] = dateStr.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d) + delta * 86_400_000);
  return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, "0")}-${String(dt.getUTCDate()).padStart(2, "0")}`;
}

function formatTimeWib(iso: string): string {
  try {
    const dt = new Date(new Date(iso).getTime() + 7 * 60 * 60 * 1000);
    return `${String(dt.getUTCHours()).padStart(2, "0")}:${String(dt.getUTCMinutes()).padStart(2, "0")}`;
  } catch {
    return iso.slice(11, 16);
  }
}

export function VisitorSummaryPanel() {
  const [selectedDate, setSelectedDate] = useState<string>("");
  const [days, setDays] = useState<number>(7);
  const [logFilter, setLogFilter] = useState<"human" | "bot" | "all">("human");
  const [data, setData] = useState<VisitorAnalyticsResponse | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async (dateArg: string, daysArg: number) => {
    setLoading(true);
    setError(null);
    try {
      const qs = new URLSearchParams({
        days: String(daysArg),
        limit: "50",
        includeBots: "1",
      });
      if (dateArg) qs.set("date", dateArg);
      const res = await fetch(`/api/visitors/summary?${qs.toString()}`, {
        credentials: "include",
        cache: "no-store",
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = (await res.json()) as VisitorAnalyticsResponse;
      setData(json);
      if (!dateArg) setSelectedDate(json.selectedDate);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal memuat rangkuman");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load(selectedDate, days);
  }, [selectedDate, days, load]);

  const cardStyle: React.CSSProperties = {
    background: "var(--theme-elevation-50)",
    border: "1px solid var(--theme-elevation-150)",
    borderRadius: 6,
    padding: "14px 16px",
  };

  const btnStyle = (active = false, disabled = false): React.CSSProperties => ({
    padding: "6px 10px",
    fontSize: 12,
    fontWeight: 500,
    borderRadius: 4,
    border: `1px solid ${active ? "var(--theme-text)" : "var(--theme-elevation-200)"}`,
    background: active ? "var(--theme-text)" : "var(--theme-elevation-0)",
    color: active ? "var(--theme-bg)" : "var(--theme-text)",
    cursor: disabled ? "not-allowed" : "pointer",
    opacity: disabled ? 0.45 : 1,
  });

  if (error && !data) {
    return (
      <div style={{ ...cardStyle, marginBottom: 20 }}>
        <strong>Rangkuman Pengunjung</strong> — gagal memuat ({error})
      </div>
    );
  }

  const todayDate = data?.todayDate ?? selectedDate;
  const activeDate = data?.selectedDate ?? selectedDate;
  const isToday = Boolean(activeDate && todayDate && activeDate >= todayDate);
  const summary = data?.summary;

  const maxDailyTotal = data
    ? Math.max(1, ...data.daily.map((d) => d.humanSessions + d.botSessions))
    : 1;

  const filteredLogs = (data?.logs ?? []).filter((row) => {
    if (logFilter === "human") return !row.isBot;
    if (logFilter === "bot") return row.isBot;
    return true;
  });

  const delta = summary?.comparison.humanSessionDelta ?? 0;
  const deltaPct = summary?.comparison.humanSessionDeltaPct;
  const deltaText =
    delta === 0
      ? "sama dgn kemarin"
      : `${delta > 0 ? "+" : ""}${delta}${deltaPct !== null && deltaPct !== undefined ? ` (${delta > 0 ? "+" : ""}${deltaPct}%)` : ""} vs ${summary ? formatShortDate(summary.comparison.prevDate) : "kemarin"}`;

  return (
    <section style={{ marginBottom: 24, display: "flex", flexDirection: "column", gap: 14 }}>
      {/* Header & Date Controls */}
      <div
        style={{
          ...cardStyle,
          display: "flex",
          flexWrap: "wrap",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 12,
        }}
      >
        <div>
          <div style={{ fontSize: 16, fontWeight: 600 }}>
            Rangkuman Pengunjung Harian
          </div>
          <div style={{ fontSize: 12, color: "var(--theme-elevation-600)", marginTop: 2 }}>
            {activeDate ? formatDateId(activeDate, todayDate) : "Memuat..."} · Zona waktu WIB (UTC+7)
            {data?.overview && (
              <>
                {" · "}7h: <strong>{data.overview.last7d.humanSessions}</strong> manusia /{" "}
                {data.overview.last7d.botSessions} bot
                {" · "}30h: <strong>{data.overview.last30d.humanSessions}</strong> manusia /{" "}
                {data.overview.last30d.botSessions} bot
              </>
            )}
          </div>
        </div>

        <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 6 }}>
          <button
            type="button"
            style={btnStyle()}
            disabled={!activeDate || loading}
            onClick={() => activeDate && setSelectedDate(shiftDate(activeDate, -1))}
          >
            ◀ Kemarin
          </button>
          <input
            type="date"
            value={activeDate}
            max={todayDate || undefined}
            min={data?.earliestDate || undefined}
            onChange={(e) => e.target.value && setSelectedDate(e.target.value)}
            style={{
              padding: "5px 8px",
              fontSize: 12,
              borderRadius: 4,
              border: "1px solid var(--theme-elevation-200)",
              background: "var(--theme-elevation-0)",
              color: "var(--theme-text)",
            }}
          />
          <button
            type="button"
            style={btnStyle(false, isToday || loading)}
            disabled={isToday || loading}
            onClick={() => activeDate && setSelectedDate(shiftDate(activeDate, 1))}
          >
            Besok ▶
          </button>
          <button
            type="button"
            style={btnStyle(isToday)}
            disabled={loading}
            onClick={() => todayDate && setSelectedDate(todayDate)}
          >
            Hari Ini
          </button>
          <button
            type="button"
            style={btnStyle(Boolean(todayDate && activeDate === shiftDate(todayDate, -1)))}
            disabled={loading}
            onClick={() => todayDate && setSelectedDate(shiftDate(todayDate, -1))}
          >
            Kemarin
          </button>
          <button
            type="button"
            style={btnStyle()}
            disabled={loading}
            onClick={() => void load(activeDate, days)}
          >
            {loading ? "Memuat..." : "↻ Refresh"}
          </button>
        </div>
      </div>

      {/* KPI Cards: Human vs Bot Priority */}
      {summary && (
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))",
            gap: 12,
          }}
        >
          {/* Human KPI */}
          <div style={{ ...cardStyle, borderLeft: "3px solid #16a34a" }}>
            <div style={{ fontSize: 12, color: "var(--theme-elevation-600)", fontWeight: 500 }}>
              👤 Pengunjung Manusia
            </div>
            <div style={{ fontSize: 26, fontWeight: 700, marginTop: 4 }}>
              {summary.human.sessions}{" "}
              <span style={{ fontSize: 13, fontWeight: 400, color: "var(--theme-elevation-600)" }}>
                sesi ({summary.human.uniqueVisitors} unik)
              </span>
            </div>
            <div style={{ fontSize: 12, marginTop: 4, color: "var(--theme-elevation-700)" }}>
              <strong>{summary.human.hits}</strong> pageview ·{" "}
              <span style={{ color: delta > 0 ? "#16a34a" : delta < 0 ? "#dc2626" : "inherit" }}>
                {deltaText}
              </span>
            </div>
          </div>

          {/* Bot KPI */}
          <div style={{ ...cardStyle, borderLeft: "3px solid #9333ea" }}>
            <div style={{ fontSize: 12, color: "var(--theme-elevation-600)", fontWeight: 500 }}>
              🤖 Bot &amp; Crawler
            </div>
            <div style={{ fontSize: 26, fontWeight: 700, marginTop: 4 }}>
              {summary.bot.sessions}{" "}
              <span style={{ fontSize: 13, fontWeight: 400, color: "var(--theme-elevation-600)" }}>
                sesi ({summary.bot.hits} hit)
              </span>
            </div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 6 }}>
              {(Object.keys(BOT_CAT_META) as BotCategory[])
                .filter((k) => summary.bot.categories[k] > 0)
                .map((k) => (
                  <span
                    key={k}
                    style={{
                      fontSize: 11,
                      padding: "1px 6px",
                      borderRadius: 999,
                      border: `1px solid ${BOT_CAT_META[k].color}`,
                      color: BOT_CAT_META[k].color,
                    }}
                  >
                    {BOT_CAT_META[k].label}: {summary.bot.categories[k]}
                  </span>
                ))}
              {summary.bot.sessions === 0 && (
                <span style={{ fontSize: 12, color: "var(--theme-elevation-500)" }}>
                  Tidak ada bot tercatat
                </span>
              )}
            </div>
          </div>

          {/* Site vs Blog KPI (Human) */}
          <div style={cardStyle}>
            <div style={{ fontSize: 12, color: "var(--theme-elevation-600)", fontWeight: 500 }}>
              🌐 Situs Utama vs Blog (Manusia)
            </div>
            <div style={{ fontSize: 20, fontWeight: 700, marginTop: 6 }}>
              🏠 {summary.human.site}{" "}
              <span style={{ fontSize: 12, fontWeight: 400, color: "var(--theme-elevation-600)" }}>
                tionusa.id
              </span>
              {" · "}📝 {summary.human.blog}{" "}
              <span style={{ fontSize: 12, fontWeight: 400, color: "var(--theme-elevation-600)" }}>
                blog
              </span>
            </div>
            <div style={{ fontSize: 12, marginTop: 6, color: "var(--theme-elevation-600)" }}>
              Bot: 🏠 {summary.bot.site} · 📝 {summary.bot.blog}
            </div>
          </div>

          {/* Device KPI (Human) */}
          <div style={cardStyle}>
            <div style={{ fontSize: 12, color: "var(--theme-elevation-600)", fontWeight: 500 }}>
              📱 Perangkat (Manusia)
            </div>
            <div style={{ fontSize: 16, fontWeight: 600, marginTop: 8, lineHeight: 1.6 }}>
              📱 Mobile: {summary.human.devices.mobile} · 💻 Desktop: {summary.human.devices.desktop}
              {summary.human.devices.tablet > 0 ? ` · Tablet: ${summary.human.devices.tablet}` : ""}
            </div>
            <div style={{ fontSize: 12, marginTop: 2, color: "var(--theme-elevation-600)" }}>
              Total semua lalu lintas: {summary.totalSessions} sesi ({summary.totalHits} hit)
            </div>
          </div>
        </div>
      )}

      {/* Multi-day Daily Trend (clickable rows to inspect previous days) */}
      {data && (
        <div style={cardStyle}>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              marginBottom: 10,
              flexWrap: "wrap",
              gap: 8,
            }}
          >
            <div style={{ fontSize: 13, fontWeight: 600 }}>
              📅 Riwayat Harian (klik tanggal untuk buka rangkuman hari itu)
            </div>
            <div style={{ display: "flex", gap: 6 }}>
              {[7, 14, 30].map((n) => (
                <button
                  key={n}
                  type="button"
                  style={btnStyle(days === n)}
                  onClick={() => setDays(n)}
                >
                  {n} Hari
                </button>
              ))}
            </div>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
            {data.daily.map((row) => {
              const isSelected = row.date === activeDate;
              const humanW = Math.round((row.humanSessions / maxDailyTotal) * 100);
              const botW = Math.round((row.botSessions / maxDailyTotal) * 100);
              return (
                <button
                  key={row.date}
                  type="button"
                  onClick={() => setSelectedDate(row.date)}
                  style={{
                    display: "grid",
                    gridTemplateColumns: "92px 1fr 180px 140px",
                    alignItems: "center",
                    gap: 10,
                    padding: "6px 8px",
                    textAlign: "left",
                    borderRadius: 4,
                    border: isSelected
                      ? "1px solid var(--theme-text)"
                      : "1px solid transparent",
                    background: isSelected ? "var(--theme-elevation-100)" : "transparent",
                    color: "var(--theme-text)",
                    cursor: "pointer",
                    fontSize: 12,
                  }}
                >
                  <span style={{ fontWeight: isSelected ? 700 : 500 }}>
                    {formatShortDate(row.date)}
                    {row.date === todayDate ? " •" : ""}
                  </span>
                  <div
                    style={{
                      display: "flex",
                      height: 10,
                      borderRadius: 3,
                      overflow: "hidden",
                      background: "var(--theme-elevation-150)",
                    }}
                    title={`Manusia: ${row.humanSessions} sesi (${row.humanHits} pageview), Bot: ${row.botSessions} sesi`}
                  >
                    {humanW > 0 && (
                      <div style={{ width: `${humanW}%`, background: "#16a34a" }} />
                    )}
                    {botW > 0 && (
                      <div style={{ width: `${botW}%`, background: "#9333ea", opacity: 0.65 }} />
                    )}
                  </div>
                  <span style={{ whiteSpace: "nowrap" }}>
                    <strong style={{ color: "#16a34a" }}>👤 {row.humanSessions}</strong>{" "}
                    <span style={{ color: "var(--theme-elevation-600)" }}>({row.humanHits}x)</span>
                    {" · "}
                    <span style={{ color: "#9333ea" }}>🤖 {row.botSessions}</span>
                  </span>
                  <span
                    style={{
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                      whiteSpace: "nowrap",
                      color: "var(--theme-elevation-600)",
                      fontFamily: "monospace",
                      fontSize: 11,
                    }}
                  >
                    {row.topPath ?? "—"}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Breakdown Grid: Top Paths, Sources, Countries, Bots */}
      {summary && (
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
            gap: 12,
          }}
        >
          <div style={cardStyle}>
            <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 8 }}>
              🔥 Halaman Terpopuler (Manusia)
            </div>
            {summary.human.topPaths.length === 0 ? (
              <div style={{ fontSize: 12, color: "var(--theme-elevation-500)" }}>Belum ada kunjungan manusia.</div>
            ) : (
              summary.human.topPaths.map((p) => (
                <div
                  key={p.path}
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    gap: 8,
                    fontSize: 12,
                    padding: "3px 0",
                    borderBottom: "1px solid var(--theme-elevation-100)",
                  }}
                >
                  <span style={{ fontFamily: "monospace", overflow: "hidden", textOverflow: "ellipsis" }}>
                    {p.path}
                  </span>
                  <strong style={{ whiteSpace: "nowrap" }}>
                    {p.hits}x ({p.sessions})
                  </strong>
                </div>
              ))
            )}
          </div>

          <div style={cardStyle}>
            <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 8 }}>
              📣 Sumber Trafik (Manusia)
            </div>
            {summary.human.topSources.length === 0 ? (
              <div style={{ fontSize: 12, color: "var(--theme-elevation-500)" }}>—</div>
            ) : (
              summary.human.topSources.map((s) => (
                <div
                  key={s.source}
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    fontSize: 12,
                    padding: "3px 0",
                    borderBottom: "1px solid var(--theme-elevation-100)",
                  }}
                >
                  <span>{s.source}</span>
                  <strong>{s.sessions} sesi</strong>
                </div>
              ))
            )}
          </div>

          <div style={cardStyle}>
            <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 8 }}>
              🌍 Negara (Manusia)
            </div>
            {summary.human.topCountries.length === 0 ? (
              <div style={{ fontSize: 12, color: "var(--theme-elevation-500)" }}>—</div>
            ) : (
              summary.human.topCountries.map((c) => (
                <div
                  key={c.country}
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    fontSize: 12,
                    padding: "3px 0",
                    borderBottom: "1px solid var(--theme-elevation-100)",
                  }}
                >
                  <span>{c.country}</span>
                  <strong>{c.sessions} sesi</strong>
                </div>
              ))
            )}
          </div>

          <div style={cardStyle}>
            <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 8 }}>
              🤖 Bot Teraktif Hari Ini
            </div>
            {summary.bot.topBots.length === 0 ? (
              <div style={{ fontSize: 12, color: "var(--theme-elevation-500)" }}>Tidak ada bot.</div>
            ) : (
              summary.bot.topBots.map((b) => (
                <div
                  key={b.name}
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    gap: 6,
                    fontSize: 12,
                    padding: "3px 0",
                    borderBottom: "1px solid var(--theme-elevation-100)",
                  }}
                >
                  <span>
                    {b.name}{" "}
                    <span
                      style={{
                        fontSize: 10,
                        color: BOT_CAT_META[b.category].color,
                      }}
                    >
                      [{BOT_CAT_META[b.category].label}]
                    </span>
                  </span>
                  <strong>
                    {b.sessions} ({b.hits}x)
                  </strong>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* Selected Day Filtered Visit Log */}
      {data && (
        <div style={cardStyle}>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              marginBottom: 10,
              flexWrap: "wrap",
              gap: 8,
            }}
          >
            <div style={{ fontSize: 13, fontWeight: 600 }}>
              📋 Log Kunjungan {formatShortDate(activeDate)} ({filteredLogs.length} tampil)
            </div>
            <div style={{ display: "flex", gap: 6 }}>
              <button
                type="button"
                style={btnStyle(logFilter === "human")}
                onClick={() => setLogFilter("human")}
              >
                👤 Manusia ({summary?.human.sessions ?? 0})
              </button>
              <button
                type="button"
                style={btnStyle(logFilter === "bot")}
                onClick={() => setLogFilter("bot")}
              >
                🤖 Bot ({summary?.bot.sessions ?? 0})
              </button>
              <button
                type="button"
                style={btnStyle(logFilter === "all")}
                onClick={() => setLogFilter("all")}
              >
                Semua ({summary?.totalSessions ?? 0})
              </button>
            </div>
          </div>

          {filteredLogs.length === 0 ? (
            <div style={{ fontSize: 12, color: "var(--theme-elevation-500)", padding: "8px 0" }}>
              Tidak ada data untuk filter ini pada {formatShortDate(activeDate)}.
            </div>
          ) : (
            <div style={{ overflowX: "auto" }}>
              <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12 }}>
                <thead>
                  <tr
                    style={{
                      textAlign: "left",
                      borderBottom: "1px solid var(--theme-elevation-200)",
                      color: "var(--theme-elevation-600)",
                    }}
                  >
                    <th style={{ padding: "6px 8px" }}>Jam</th>
                    <th style={{ padding: "6px 8px" }}>Tipe</th>
                    <th style={{ padding: "6px 8px" }}>Situs &amp; Halaman</th>
                    <th style={{ padding: "6px 8px" }}>Hits</th>
                    <th style={{ padding: "6px 8px" }}>Sumber</th>
                    <th style={{ padding: "6px 8px" }}>Perangkat</th>
                    <th style={{ padding: "6px 8px" }}>Negara / IP</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredLogs.map((row) => {
                    const extraPaths = Math.max(0, Object.keys(row.visitedPaths).length - 1);
                    return (
                      <tr
                        key={row.id}
                        style={{ borderBottom: "1px solid var(--theme-elevation-100)" }}
                      >
                        <td style={{ padding: "6px 8px", whiteSpace: "nowrap" }}>
                          {formatTimeWib(row.at)}
                        </td>
                        <td style={{ padding: "6px 8px", whiteSpace: "nowrap" }}>
                          {row.isBot ? (
                            <span
                              style={{
                                fontSize: 11,
                                padding: "2px 6px",
                                borderRadius: 4,
                                background: "rgba(147, 51, 234, 0.14)",
                                color: "#9333ea",
                                fontWeight: 600,
                              }}
                            >
                              🤖 {row.botName || "Bot"}
                              {row.botCategory ? ` · ${BOT_CAT_META[row.botCategory].label}` : ""}
                            </span>
                          ) : (
                            <span
                              style={{
                                fontSize: 11,
                                padding: "2px 6px",
                                borderRadius: 4,
                                background: "rgba(22, 163, 74, 0.14)",
                                color: "#16a34a",
                                fontWeight: 600,
                              }}
                            >
                              👤 Manusia
                            </span>
                          )}
                        </td>
                        <td style={{ padding: "6px 8px", fontFamily: "monospace" }}>
                          {row.host === "blog" ? "📝" : "🏠"} {row.path}
                          {extraPaths > 0 && (
                            <span
                              style={{
                                marginLeft: 6,
                                fontSize: 11,
                                color: "var(--theme-elevation-600)",
                              }}
                              title={Object.entries(row.visitedPaths)
                                .map(([p, c]) => `${p} (${c}x)`)
                                .join("\n")}
                            >
                              +{extraPaths} hal
                            </span>
                          )}
                        </td>
                        <td style={{ padding: "6px 8px", fontWeight: 600 }}>{row.hits}x</td>
                        <td style={{ padding: "6px 8px" }}>{row.source}</td>
                        <td style={{ padding: "6px 8px" }}>{row.device}</td>
                        <td style={{ padding: "6px 8px", whiteSpace: "nowrap" }}>
                          {row.country || "—"}
                          {row.ip ? (
                            <span
                              style={{
                                marginLeft: 6,
                                fontFamily: "monospace",
                                fontSize: 11,
                                color: "var(--theme-elevation-600)",
                              }}
                            >
                              {row.ip}
                            </span>
                          ) : null}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
