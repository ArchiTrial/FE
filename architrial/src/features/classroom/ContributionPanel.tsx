import { AlertTriangle, RotateCcw } from "lucide-react";
import { Badge } from "@/components/ui";
import { leaderReviewsOf, type PeerReviewStatus } from "@/features/student/PeerReview";

export type MemberGrading = {
  mode: "equal" | "individual";
  scores: Record<string, number>;
  factors?: Record<string, number>;
  note?: string;
};

const CRITERIA_KEYS = ["contrib", "punctual", "collab", "skill"] as const;

const STATUS_BADGE: Record<PeerReviewStatus | "unreviewed", { label: string; tone: string }> = {
  pending: { label: "Chờ xác nhận", tone: "blue" },
  accepted: { label: "Đã chấp nhận", tone: "green" },
  disputed: { label: "Từ chối — cần xem lại", tone: "red" },
  rejected_appeal: { label: "Giữ nguyên đánh giá", tone: "amber" },
  unreviewed: { label: "Chưa đánh giá", tone: "slate" },
};

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

export function computeContributionRows(group: any, demoRealName: string, groupScore: number) {
  const real = (n: string) => (n === "@me" ? demoRealName : n);
  const members: string[] = (group?.members || []).map(real);
  const leaderName = real(group?.leader || "");
  const reviews = leaderReviewsOf(group?.peerReviews, leaderName);

  const rawRows = members.map((name) => {
    const rev = reviews[name] || (name === demoRealName ? reviews["@me"] : undefined);
    const avg = rev?.scores
      ? CRITERIA_KEYS.reduce((s, k) => s + (Number(rev.scores[k]) || 0), 0) / CRITERIA_KEYS.length
      : null;
    const isLeader = name === leaderName;
    const status: PeerReviewStatus | "unreviewed" = rev
      ? isLeader
        ? "accepted"
        : rev.status || "pending"
      : "unreviewed";
    return {
      name,
      isLeader,
      rev,
      avg,
      status,
    };
  });

  const scoredAvgs = rawRows.map((r) => r.avg).filter((x): x is number => x !== null && x > 0);
  const groupAvg = scoredAvgs.length
    ? scoredAvgs.reduce((s, x) => s + x, 0) / scoredAvgs.length
    : 0;

  return rawRows.map((r) => {
    const factor =
      r.avg !== null && groupAvg > 0 ? +clamp(r.avg / groupAvg, 0.7, 1.1).toFixed(2) : 1;
    const suggested = Math.min(100, Math.max(0, Math.round(groupScore * factor)));
    return { ...r, factor, suggested };
  });
}

export function InstructorContributionPanel({
  group,
  demoRealName,
  groupScore,
  value,
  onChange,
}: {
  group: any;
  demoRealName: string;
  groupScore: number;
  value?: MemberGrading;
  onChange: (next: MemberGrading) => void;
}) {
  const rows = computeContributionRows(group, demoRealName, groupScore);
  if (!rows.length) return null;

  const disputedCount = rows.filter((r) => r.status === "disputed").length;
  const hasAnyReview = rows.some((r) => r.rev);
  const mode = value?.mode || "equal";
  const currentScores: Record<string, number> = Object.fromEntries(
    rows.map((r) => [
      r.name,
      value?.scores?.[r.name] !== undefined ? value.scores[r.name] : r.suggested,
    ]),
  );
  const factorsMap = Object.fromEntries(rows.map((r) => [r.name, r.factor]));

  const switchMode = (nextMode: "equal" | "individual") => {
    if (nextMode === "equal") {
      onChange({
        mode: "equal",
        scores: Object.fromEntries(rows.map((r) => [r.name, groupScore])),
        factors: factorsMap,
        note: value?.note || "",
      });
    } else {
      onChange({
        mode: "individual",
        scores: currentScores,
        factors: factorsMap,
        note: value?.note || "",
      });
    }
  };

  const applySuggested = () => {
    onChange({
      mode: "individual",
      scores: Object.fromEntries(rows.map((r) => [r.name, r.suggested])),
      factors: factorsMap,
      note: value?.note || "",
    });
  };

  return (
    <section className="box stack">
      <div className="row justify-between flex-wrap">
        <div>
          <h3 style={{ margin: 0 }}>Đánh giá đóng góp nhóm (tham khảo)</h3>
          <small className="muted">
            Trưởng nhóm chấm 4 tiêu chí · Hệ số chuẩn hóa kẹp biên 0.70× – 1.10×, tối đa 100 điểm.
            Giảng viên là người quyết định cuối cùng.
          </small>
        </div>
        {disputedCount > 0 && (
          <Badge tone="red">
            <AlertTriangle size={13} />
            {disputedCount} phản hồi từ chối
          </Badge>
        )}
      </div>

      {disputedCount > 0 && (
        <div className="notice amber" role="alert">
          Có {disputedCount} thành viên đang từ chối đánh giá của trưởng nhóm. Hãy xem kỹ lý do của
          hai bên trước khi áp dụng điểm cá nhân.
        </div>
      )}

      {!hasAnyReview && (
        <p className="muted">
          Trưởng nhóm chưa gửi đánh giá đóng góp nào. Mặc định cả nhóm nhận cùng điểm bài nộp (
          {groupScore}/100).
        </p>
      )}

      <div className="tablewrap">
        <table>
          <thead>
            <tr>
              <th>Thành viên</th>
              <th>Trung bình</th>
              <th>Trạng thái xác nhận</th>
              <th>Hệ số đề xuất</th>
              <th>Điểm đề xuất</th>
              {mode === "individual" && <th>Điểm cá nhân chốt</th>}
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => {
              const badge = STATUS_BADGE[r.status];
              return (
                <tr key={r.name}>
                  <td>
                    <strong>{r.name}</strong>
                    {r.isLeader && (
                      <>
                        {" "}
                        <Badge tone="brand">Trưởng nhóm</Badge>
                      </>
                    )}
                    {r.rev?.note && (
                      <div>
                        <small className="muted">Nhận xét: {r.rev.note}</small>
                      </div>
                    )}
                    {r.rev?.memberReason && (
                      <div>
                        <small className="red">Lý do SV từ chối: {r.rev.memberReason}</small>
                      </div>
                    )}
                    {r.rev?.leaderReply && (
                      <div>
                        <small className="amber">Phản hồi trưởng nhóm: {r.rev.leaderReply}</small>
                      </div>
                    )}
                  </td>
                  <td>
                    {r.avg !== null ? `${r.avg.toFixed(1)}/5` : "—"}
                    {r.rev?.scores && (
                      <div>
                        <small className="muted">
                          ĐG {r.rev.scores.contrib} · ĐH {r.rev.scores.punctual} · PH{" "}
                          {r.rev.scores.collab} · CM {r.rev.scores.skill}
                        </small>
                      </div>
                    )}
                  </td>
                  <td>
                    <Badge tone={badge.tone}>{badge.label}</Badge>
                  </td>
                  <td>{r.factor.toFixed(2)}×</td>
                  <td>{r.suggested}/100</td>
                  {mode === "individual" && (
                    <td>
                      <input
                        aria-label={`Điểm cá nhân cho ${r.name}`}
                        type="number"
                        min={0}
                        max={100}
                        style={{ width: 84 }}
                        value={currentScores[r.name]}
                        onChange={(e) => {
                          const num = Math.max(0, Math.min(100, Math.round(+e.target.value || 0)));
                          onChange({
                            mode: "individual",
                            scores: { ...currentScores, [r.name]: num },
                            factors: factorsMap,
                            note: value?.note || "",
                          });
                        }}
                      />
                    </td>
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="row flex-wrap justify-between">
        <div className="row flex-wrap">
          <label className="row">
            <input
              type="radio"
              name="member-grade-mode"
              checked={mode === "equal"}
              onChange={() => switchMode("equal")}
            />
            Đồng điểm nhóm ({groupScore}/100)
          </label>
          <label className="row">
            <input
              type="radio"
              name="member-grade-mode"
              checked={mode === "individual"}
              onChange={() => switchMode("individual")}
            />
            Điều chỉnh điểm cá nhân theo đóng góp
          </label>
        </div>
        {mode === "individual" && (
          <button type="button" onClick={applySuggested}>
            <RotateCcw size={14} />
            Điền điểm đề xuất
          </button>
        )}
      </div>

      {mode === "individual" && (
        <label>
          Ghi chú điều chỉnh điểm cá nhân (hiển thị cho sinh viên)
          <textarea
            rows={2}
            placeholder="Ví dụ: Điều chỉnh dựa trên đóng góp thực tế và giải trình hai bên…"
            value={value?.note || ""}
            onChange={(e) =>
              onChange({
                mode: "individual",
                scores: currentScores,
                factors: factorsMap,
                note: e.target.value,
              })
            }
          />
        </label>
      )}
    </section>
  );
}
