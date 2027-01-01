import { useState } from "react";
import { Sparkles, LockKeyhole, ShieldCheck } from "lucide-react";
import { Badge, Field, Modal, Table } from "@/components/ui";
import { initial } from "@/features/editor/Editor";
import { names } from "@/lib/model";
import SubmissionFlow, { statusOf, policyOf } from "./SubmissionFlow";
import { Flag } from "@/components/DataGrid";
import { rubricFor, fitGrade, defaultItems } from "@/features/instructor/Rubrics";
import { Diagram, total } from "./records";
import { seed as groupSeed } from "./Groups";
import { InstructorContributionPanel, computeContributionRows } from "./ContributionPanel";
import { runs } from "./Analytics";
export const criteria = ["Kiến trúc", "Hiệu suất", "Phân tích"],
  weights = [40, 35, 25],
  desc = [
    "Đúng cấu trúc ba tầng, kết nối hợp lệ",
    "P95 ≤ 300 ms, hoàn tất ≥ 95%",
    "Giải thích nút thắt và hướng cải tiến",
  ];
export const sample = {
  task: "Mô phỏng kiến trúc thương mại điện tử",
  design: "Three-Tier Architecture v2",
  run: runs[0],
  reason:
    "Nhóm dùng Cache cho truy vấn danh mục và ba bản sao Application Server để phân phối tải.",
  suggest: "Tối ưu chỉ mục sản phẩm để giảm hàng đợi tại Database.",
  miss: "",
};
function Summary({ s, name = "" }) {
  return (
    <div className="box">
      <h3>
        {name || (s.group ? "Nhóm " + s.group : "Bản nộp")} · {s.task}
      </h3>
      <strong>
        {s.design} · {s.run}
      </strong>
      {s.id && <p>Mã bài nộp: {s.id}</p>}
      <Diagram graph={s.graph} />
      {!s.metrics && (
        <p>
          {s.run === runs[0]
            ? "P95 246 ms · Hoàn tất 98,3% · Đạt mục tiêu"
            : "P95 325 ms · Hoàn tất 90,8% · Chưa đạt mục tiêu"}
        </p>
      )}
      <hr />
      <h3>Giải thích của nhóm</h3>
      {s.reason}
      {s.miss && <p>Nguyên nhân: {s.miss}</p>}
      <p>Cải tiến: {s.suggest}</p>
      {s.metrics && (
        <p>
          {s.metrics.id}: P95 {s.metrics.p95} ms, thông lượng {s.metrics.tput} req/s, hoàn tất{" "}
          {s.metrics.completion}%, nút thắt {s.metrics.bottleneck}
        </p>
      )}
      {s.by && <p>Người nộp: {s.by}</p>}
    </div>
  );
}
export default function Review({
  page,
  data,
  role,
  update,
  notify,
  go,
  aiEnabled,
  aiConfig,
  aiTemplates = [],
  trackAI,
  account,
  components,
}: any) {
  const rubric = rubricFor(data, data.snapshots.at(-1)?.task || data.task),
    criteria = rubric.items.map((c) => c.name),
    weights = rubric.items.map((c) => c.weight),
    desc = rubric.items.map((c) => c.desc);
  const myGroupObj =
    !role && data.myGroup
      ? { members: [], leader: "", ...groupSeed[data.myGroup], ...data.groupMeta?.[data.myGroup] }
      : null;
  const gradingGroupObj =
    role === 1 && data.myGroup
      ? {
          id: data.myGroup,
          members: [],
          leader: "",
          ...groupSeed[data.myGroup],
          ...data.groupMeta?.[data.myGroup],
        }
      : null;
  const demoRealName = data.members?.[0] || "Nguyễn Minh Anh";
  const isLeader = role !== 0 || !myGroupObj || myGroupObj.leader === "@me";
  const [step, S] = useState(data.snapshots.length ? 3 : 0),
    [form, F] = useState({
      ...sample,
      task: data.task,
      reason: "",
      suggest: "",
      ...(data.versions.includes(sample.design) ? {} : { design: data.versions.at(-1), run: "" }),
    }),
    [selectedDesigns, setSelectedDesigns] = useState<string[]>(
      [data.versions.includes(sample.design) ? sample.design : data.versions.at(-1)].filter(
        Boolean,
      ),
    ),
    [perfChoice, setPerfChoice] = useState<string>(
      data.versions.includes(sample.design) ? sample.design : data.versions.at(-1) || "",
    ),
    [dialog, M] = useState(""),
    [grade, G] = useState(
      fitGrade(
        data.draft || { scores: rubric.items.map(() => 0), comments: [], feedback: "" },
        rubric.items,
      ),
    ),
    [inspectEntry, setInspectEntry] = useState(""),
    [correctionReason, setCorrectionReason] = useState(""),
    [ai, A] = useState(
      "Vì sao nhóm chọn ba bản sao? Hãy bổ sung số liệu về độ trễ khi Cache không có dữ liệu.",
    ),
    [approved, H] = useState(false);
  const logAi = (decision) =>
    update({
      aiLog: [
        { at: new Date().toISOString(), attempt: data.snapshots.length, decision, text: ai },
        ...(data.aiLog || []),
      ],
    });
  const policy = policyOf(data);
  const [agree, setAgree] = useState(false);
  const catalogName = (k: number) => components?.[k]?.name || names[k] || "";
  const list = (t) =>
    String(t || "")
      .split(/[,;·\n]+/)
      .map((x) => x.trim().toLowerCase())
      .filter(Boolean);
  const allCatalogNames = components?.length
    ? components.filter((c) => !c.archived).map((c) => c.name)
    : names;
  const runForDesign = (dName: string) =>
    // TODO(BE): Remove hardcoded demo run IDs once real simulation_runs table exists.
    (data.simRuns || []).find((r) => r.design === dName && !r.cancelled && !r.error) ||
    (dName === sample.design
      ? { id: runs[0] }
      : dName === "Three-Tier Architecture v1"
        ? { id: runs[1] }
        : undefined);
  const batchEntries = selectedDesigns.map((dName) => {
    const idx = data.versions.indexOf(dName);
    const g = data["v" + (idx + 1)] || initial;
    const r = (data.simRuns || []).find((x) => x.design === dName && !x.cancelled && !x.error);
    return {
      design: dName,
      graph: structuredClone(g),
      run:
        r?.id ||
        (dName === sample.design ? runs[0] : dName === "Three-Tier Architecture v1" ? runs[1] : ""),
      metrics: r,
    };
  });
  const primaryEntry = batchEntries.find((e) => e.design === perfChoice) || batchEntries[0];
  const brief = data.meta?.[data.task] || {},
    vi = data.versions.indexOf(primaryEntry?.design || form.design);
  const graph = primaryEntry?.graph || data["v" + (vi + 1)] || initial;
  const sim =
      primaryEntry?.metrics ||
      (data.simRuns || []).find((r) => r.design === form.design && !r.cancelled && !r.error),
    runId = primaryEntry?.run || sim?.id || form.run;
  const missingByEntry = batchEntries.flatMap((ent) => {
    const ekinds = (ent.graph?.nodes || []).map((n) => catalogName(n.k));
    const miss = allCatalogNames.filter(
      (n) => list(brief.required).includes(n.toLowerCase()) && !ekinds.includes(n),
    );
    return miss.length ? [`${ent.design}: ${miss.join(", ")}`] : [];
  });
  const bannedByEntry = batchEntries.flatMap((ent) => {
    const ekinds = (ent.graph?.nodes || []).map((n) => catalogName(n.k));
    const bad = allCatalogNames.filter(
      (n) => list(brief.restricted).includes(n.toLowerCase()) && ekinds.includes(n),
    );
    return bad.length ? [`${ent.design}: ${bad.join(", ")}`] : [];
  });
  const allEntriesHaveRun = batchEntries.length > 0 && batchEntries.every((e) => !!e.run);
  const checks: [string, boolean][] = [
    ["Chọn ít nhất một phiên bản thiết kế", batchEntries.length > 0],
    ["Tất cả bản thiết kế đều có kết quả mô phỏng", allEntriesHaveRun],
    ["Có giải thích", !!form.reason?.trim()],
    ["Có phân tích nút thắt", !!form.miss?.trim()],
    ["Có đề xuất cải tiến", !!form.suggest?.trim()],
    [
      missingByEntry.length
        ? "Thiếu thành phần: " + missingByEntry.join(" | ")
        : "Đủ thành phần bắt buộc",
      !missingByEntry.length,
    ],
    [
      bannedByEntry.length
        ? "Dùng thành phần bị cấm: " + bannedByEntry.join(" | ")
        : "Không dùng thành phần bị cấm",
      !bannedByEntry.length,
    ],
  ];
  const last = data.snapshots.at(-1),
    score = (g) => g.scores.reduce((a, b) => a + b, 0),
    patch = (p) => G({ ...grade, ...p }),
    summary = (g) => {
      const grpTotal = score(g);
      const mg = g.memberGrading;
      const isInd = mg?.mode === "individual" && mg?.scores;
      const myPersonal =
        !role && isInd && account?.name ? mg.scores[account.name] : undefined;
      return (
        <div className="box stack">
          <div className="row justify-between flex-wrap">
            <h2 style={{ margin: 0 }}>
              {isInd ? `Điểm bài nộp của nhóm · ${grpTotal}/100` : `Tổng điểm · ${grpTotal}/100`}
            </h2>
            {myPersonal !== undefined && (
              <Badge tone="brand">Điểm cá nhân của bạn: {myPersonal}/100</Badge>
            )}
          </div>
          {isInd && myPersonal !== undefined && (
            <p className="muted">
              Hệ số đóng góp áp dụng:{" "}
              <strong>{(mg.factors?.[account.name] ?? 1).toFixed(2)}×</strong>
              {mg.note ? ` · ${mg.note}` : ""}
            </p>
          )}
          {role === 1 && isInd && (
            <p className="muted">
              Đang áp dụng điểm cá nhân:{" "}
              {Object.entries<number>(mg.scores)
                .map(([n, sc]) => `${n}: ${sc}/100`)
                .join(" · ")}
            </p>
          )}
          {(g.items || defaultItems()).map((c, i) => (
            <p key={i}>
              {c.name} · {g.scores[i]}/{c.weight} — {g.comments[i]}
            </p>
          ))}
          {g.feedback}
          {[
            ["strengths", "Điểm mạnh"],
            ["weaknesses", "Điểm yếu"],
            ["suggestions", "Đề xuất"],
          ].map(
            ([k, t]) =>
              g[k] && (
                <p key={k}>
                  <strong>{t}:</strong> {g[k]}
                </p>
              ),
          )}
        </div>
      );
    };
  if (page === "submit" && !role)
    return (
      <>
        <h1>{step === 3 ? "Bài đã nộp" : "Nộp bài nhóm"}</h1>
        <SubmissionFlow data={data} role={role} update={update} notify={notify} />
        {step === 3 ? (
          <>
            <Badge>
              <LockKeyhole size={14} />
              Bản nộp đã khóa · Lần {data.snapshots.length}
            </Badge>
            <Summary s={last} name={data.unitName} />
            {last.entries?.length > 1 && (
              <div className="box stack">
                <h3>Các bản thiết kế trong lần nộp ({last.batchId || "Batch"})</h3>
                {last.entries.map((entry) => {
                  const chosen = (last.selectedForPerformance || last.design) === entry.design;
                  return (
                    <div className="row justify-between flex-wrap" key={entry.design}>
                      <span>
                        <strong>{entry.design}</strong> · {entry.run}
                        {chosen && (
                          <>
                            {" "}
                            <Badge tone="green">Chọn xếp hạng hiệu năng</Badge>
                          </>
                        )}
                      </span>
                      {isLeader && !chosen && (
                        <button
                          onClick={() => {
                            const updated = data.snapshots.map((s, idx) =>
                              idx === data.snapshots.length - 1
                                ? {
                                    ...s,
                                    selectedForPerformance: entry.design,
                                    design: entry.design,
                                    run: entry.run,
                                    metrics: entry.metrics,
                                    graph: entry.graph,
                                  }
                                : s,
                            );
                            update({ snapshots: updated });
                            notify("Đã chọn “" + entry.design + "” cho xếp hạng hiệu năng");
                          }}
                        >
                          Chọn xếp hạng hiệu năng
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
            <div className="box row justify-between flex-wrap">
              <div>
                <strong>Quyền chia sẻ thiết kế với lớp</strong>
                <p className="muted">
                  {last.groupConsent
                    ? `Nhóm đã đồng ý cho phép giảng viên chia sẻ thiết kế (${last.groupConsentBy || ""}).`
                    : "Chưa cho phép giảng viên chia sẻ thiết kế với cả lớp."}
                </p>
              </div>
              {isLeader && (
                <button
                  onClick={() => {
                    const nextConsent = !last.groupConsent;
                    const updated = data.snapshots.map((s, idx) =>
                      idx === data.snapshots.length - 1
                        ? {
                            ...s,
                            groupConsent: nextConsent,
                            groupConsentBy: account?.name,
                            groupConsentAt: new Date().toISOString(),
                          }
                        : s,
                    );
                    update({ snapshots: updated });
                    notify(
                      nextConsent
                        ? "Đã cấp quyền chia sẻ thiết kế với lớp"
                        : "Đã thu hồi quyền chia sẻ với lớp",
                    );
                  }}
                >
                  {last.groupConsent ? "Thu hồi quyền chia sẻ" : "Cho phép chia sẻ với lớp"}
                </button>
              )}
            </div>
            {isLeader ? (
              <button onClick={() => S(0)}>Nộp lại bằng bản mới</button>
            ) : (
              <p className="amber">
                Chỉ trưởng nhóm ({myGroupObj?.leader}) mới có quyền nộp lại hoặc đổi thiết kế xếp
                hạng.
              </p>
            )}
            {data.snapshots.slice(0, -1).map((s, i) => (
              <details key={i}>
                <summary>
                  Lần nộp {i + 1}
                  {s.grade ? " · " + total({ published: s.grade }) + "/100" : ""}
                </summary>
                <Summary s={s} />
              </details>
            ))}
          </>
        ) : (
          <>
            {!isLeader && (
              <div className="notice amber" role="alert">
                Chỉ trưởng nhóm ({myGroupObj?.leader}) mới có quyền nộp bài hoặc nộp lại. Bạn đang
                xem ở chế độ thành viên.
              </div>
            )}
            <ol className="steps" aria-label="Tiến trình nộp bài">
              {["Thiết kế và kết quả", "Giải thích và cải tiến", "Kiểm tra trước khi nộp"].map(
                (t, j) => (
                  <li
                    key={t}
                    aria-current={step === j ? "step" : undefined}
                    className={j <= step ? "brand" : "muted"}
                  >
                    <b>{j + 1}</b>
                    {t}
                  </li>
                ),
              )}
            </ol>
            {step === 0 ? (
              <div className="box stack">
                <strong>Chọn các phiên bản thiết kế nộp trong đợt này (submission batch)</strong>
                <div className="stack" style={{ gap: 8 }}>
                  {data.versions.map((vName) => {
                    const checked = selectedDesigns.includes(vName);
                    const hitRun = runForDesign(vName);
                    return (
                      <div className="row justify-between flex-wrap" key={vName}>
                        <label className="row">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={(e) => {
                              const next = e.target.checked
                                ? [...selectedDesigns, vName]
                                : selectedDesigns.filter((x) => x !== vName);
                              setSelectedDesigns(next);
                              if (next.length && !next.includes(form.design)) {
                                F({
                                  ...form,
                                  design: next[0],
                                  run: runForDesign(next[0])?.id || "",
                                  miss: "",
                                });
                              }
                              if (next.length && !next.includes(perfChoice)) setPerfChoice(next[0]);
                            }}
                          />
                          <span>{vName}</span>
                        </label>
                        {hitRun ? (
                          <Badge tone="green">{hitRun.id}</Badge>
                        ) : (
                          <Badge tone="amber">Chưa có kết quả</Badge>
                        )}
                      </div>
                    );
                  })}
                </div>
                {selectedDesigns.length > 1 && (
                  <Field
                    label="Bản thiết kế chọn cho xếp hạng hiệu năng"
                    options={selectedDesigns}
                    value={perfChoice}
                    onChange={(e) => {
                      setPerfChoice(e.target.value);
                      F({
                        ...form,
                        design: e.target.value,
                        run: runForDesign(e.target.value)?.id || "",
                      });
                    }}
                  />
                )}
                {!selectedDesigns.length ? (
                  <p className="amber">Chọn ít nhất một phiên bản thiết kế để nộp.</p>
                ) : (
                  !allEntriesHaveRun && (
                    <p className="amber">
                      Vui lòng chạy mô phỏng cho các phiên bản đã chọn trước khi nộp bài.
                    </p>
                  )
                )}
              </div>
            ) : step === 1 ? (
              <div className="box">
                {[
                  ["reason", "Giải thích lựa chọn kiến trúc"],
                  ["miss", "Phân tích nút thắt cổ chai"],
                  ["suggest", "Đề xuất cải tiến"],
                ].map(([key, label]) => (
                  <label key={key}>
                    {label}
                    <textarea
                      rows={4}
                      value={form[key]}
                      onChange={(e) => F({ ...form, [key]: e.target.value })}
                    />
                  </label>
                ))}
              </div>
            ) : (
              <>
                <Summary s={{ ...form, run: runId, metrics: sim, graph }} />
                <div className="box">
                  <h3>Checklist trước khi nộp</h3>
                  {checks.map(([t, ok]) => (
                    <p key={t} className={ok ? "green" : "amber"}>
                      {ok ? "✓" : "✗"} {t}
                    </p>
                  ))}
                  <label className={`submit-confirm${agree ? " is-checked" : ""}`}>
                    <input
                      type="checkbox"
                      checked={agree}
                      onChange={(e) => setAgree(e.target.checked)}
                      aria-required="true"
                    />
                    <ShieldCheck aria-hidden="true" className="submit-confirm-icon" />
                    <span className="submit-confirm-copy">
                      <strong>Tôi xác nhận đã đáp ứng các yêu cầu bài tập</strong>
                      <small>Kiểm tra checklist phía trên trước khi xác nhận gửi bài.</small>
                    </span>
                    <span className="submit-confirm-state">
                      {agree ? "Đã xác nhận" : "Bắt buộc"}
                    </span>
                  </label>
                </div>
              </>
            )}
            <p>
              Đã nộp {policy.used}/{policy.max} lần
              {policy.late ? " · Đã quá hạn, bài nộp sẽ được đánh dấu muộn" : ""}
            </p>
            {policy.block && <p className="amber">{policy.block}</p>}
            <div className="row justify-end">
              <button onClick={() => (step ? S(step - 1) : last ? S(3) : go("group"))}>
                Quay lại
              </button>
              <button
                className="primary"
                disabled={
                  !isLeader ||
                  !!policy.block ||
                  !batchEntries.length ||
                  !allEntriesHaveRun ||
                  (step === 1 &&
                    (!form.reason.trim() || !form.suggest.trim() || !form.miss.trim())) ||
                  (step === 2 && (!agree || checks.some((c) => !c[1])))
                }
                onClick={() => {
                  if (step === 2) {
                    if (!isLeader || policyOf(data).block || !primaryEntry) return;
                    const batchId = "BAT-" + Date.now().toString(36).toUpperCase();
                    update({
                      snapshots: [
                        ...data.snapshots.map((s, i) =>
                          i === data.snapshots.length - 1 && data.published
                            ? { ...s, grade: data.published }
                            : s,
                        ),
                        {
                          ...form,
                          id: "SUB-" + Date.now().toString(36).toUpperCase(),
                          batchId,
                          design: primaryEntry.design,
                          selectedForPerformance: primaryEntry.design,
                          entries: batchEntries,
                          graph: structuredClone(primaryEntry.graph),
                          run: primaryEntry.run,
                          metrics: primaryEntry.metrics,
                          groupConsent: false,
                          at: new Date().toISOString(),
                          late: policy.late,
                        },
                      ],
                      published: null,
                      review: null,
                      appeal: null,
                      draft: null,
                      private: null,
                    });
                    notify("Đã khóa bản nộp (" + batchId + ")");
                  }
                  S(step + 1);
                }}
              >
                {step === 2 ? "Xác nhận nộp bài" : "Tiếp tục"}
              </button>
            </div>
          </>
        )}
      </>
    );
  if (!role)
    return (
      <>
        <h1>Điểm và phản hồi{data.myGroup ? " · " + data.myGroup : ""}</h1>
        <SubmissionFlow data={data} role={role} update={update} notify={notify} account={account} />
        {data.published ? summary(data.published) : <p>Giảng viên chưa công bố điểm.</p>}
        {data.private && (
          <div className="box" style={{ whiteSpace: "pre-wrap" }}>
            <strong>Phản hồi riêng</strong>
            <p>{data.private}</p>
          </div>
        )}
      </>
    );
  if (page === "submit")
    return (
      <>
        <h1>Bài nộp của lớp</h1>
        <Table
          heads="Nhóm|Thiết kế|Trạng thái"
          rows={[["A01", (last || sample).design, <Flag value={statusOf(data)} />]]}
          open={() => go("grade")}
        />
      </>
    );
  if (!last)
    return (
      <>
        <div className="row flex-wrap">
          <h1>{page === "assistant" ? "Trợ lý phản hồi AI" : "Đánh giá bài nộp"}</h1>
          <Badge tone="ad-roleBadge-1">Giảng viên</Badge>
        </div>
        <div className="box stack">
          <p>Chưa có bài nộp nào để chấm{data.unitName ? ` cho ${data.unitName}` : ""}.</p>
          <div className="row">
            <button className="primary" onClick={() => go("submit")}>
              Mở danh sách bài nộp
            </button>
          </div>
        </div>
      </>
    );
  const activeReviewSnap = last;
  const activeEntryObj =
    activeReviewSnap.entries?.find((e) => e.design === inspectEntry) ||
    activeReviewSnap.entries?.find(
      (e) => e.design === (activeReviewSnap.selectedForPerformance || activeReviewSnap.design),
    );
  const shownSummary = activeEntryObj
    ? {
        ...activeReviewSnap,
        design: activeEntryObj.design,
        run: activeEntryObj.run,
        metrics: activeEntryObj.metrics,
        graph: activeEntryObj.graph,
      }
    : activeReviewSnap;
  const privateText = [
    grade.feedback?.trim(),
    grade.strengths?.trim() && "Điểm mạnh: " + grade.strengths.trim(),
    grade.weaknesses?.trim() && "Điểm yếu: " + grade.weaknesses.trim(),
    grade.suggestions?.trim() && "Đề xuất: " + grade.suggestions.trim(),
  ]
    .filter(Boolean)
    .join("\n");
  const actorName = account?.name || "Giảng viên";
  const updateLastSnap = (patchSnap: any, msg: string, actionLabel: string) => {
    const updated = data.snapshots.map((s, idx) =>
      idx === data.snapshots.length - 1 ? { ...s, ...patchSnap } : s,
    );
    update({
      snapshots: updated,
      history: [
        ...data.history,
        [
          data.history.length + 1,
          actionLabel,
          "—",
          actorName,
          new Date().toLocaleString("vi-VN"),
          "—",
        ],
      ],
    });
    notify(msg);
  };
  return (
    <>
      <div className="row flex-wrap">
        <h1>{page === "assistant" ? "Trợ lý phản hồi AI" : "Đánh giá bài nộp"}</h1>
        <Badge tone="ad-roleBadge-1">Giảng viên</Badge>
      </div>
      <SubmissionFlow data={data} role={role} update={update} notify={notify} account={account} />
      <div className="box row justify-between flex-wrap">
        <div className="stack" style={{ gap: 4 }}>
          <div className="row flex-wrap">
            <strong>Trạng thái xác minh & chia sẻ</strong>
            {last.verified ? (
              <Badge tone="green">Đã xác minh · {last.verifiedBy}</Badge>
            ) : (
              <Badge tone="amber">Chưa xác minh hiệu năng</Badge>
            )}
            {last.classShared && <Badge tone="blue">Đã chia sẻ với lớp</Badge>}
          </div>
          <small className="muted">
            {last.groupConsent
              ? `Nhóm đã đồng ý chia sẻ thiết kế với lớp (${last.groupConsentBy || ""}).`
              : "Nhóm chưa cấp quyền chia sẻ thiết kế với lớp."}
          </small>
        </div>
        <div className="row flex-wrap">
          <button
            onClick={() =>
              updateLastSnap(
                {
                  verified: !last.verified,
                  verifiedBy: actorName,
                  verifiedAt: new Date().toISOString(),
                },
                !last.verified
                  ? "Đã xác minh bài thi đủ điều kiện xếp hạng hiệu năng"
                  : "Đã hủy xác minh bài thi",
                !last.verified ? "Xác minh bài thi" : "Hủy xác minh bài thi",
              )
            }
          >
            {last.verified ? "Hủy xác minh" : "Xác minh bài thi"}
          </button>
          <button
            disabled={!last.groupConsent && !last.classShared}
            title={
              !last.groupConsent ? "Cần nhóm cấp quyền chia sẻ (Group Consent) trước" : undefined
            }
            onClick={() =>
              updateLastSnap(
                {
                  classShared: !last.classShared,
                  sharedBy: actorName,
                  sharedAt: new Date().toISOString(),
                },
                !last.classShared ? "Đã chia sẻ thiết kế với cả lớp" : "Đã ngừng chia sẻ với lớp",
                !last.classShared ? "Chia sẻ thiết kế với lớp" : "Ngừng chia sẻ với lớp",
              )
            }
          >
            {last.classShared ? "Ngừng chia sẻ lớp" : "Chia sẻ thiết kế với lớp"}
          </button>
        </div>
      </div>
      {last?.entries?.length > 1 && (
        <div className="row flex-wrap">
          <strong>Bản thiết kế trong đợt nộp ({last.batchId || "Batch"}):</strong>
          {last.entries.map((ent) => {
            const active = shownSummary.design === ent.design;
            const isPicked = (last.selectedForPerformance || last.design) === ent.design;
            return (
              <button
                key={ent.design}
                className={active ? "primary" : ""}
                onClick={() => setInspectEntry(ent.design)}
              >
                {ent.design}
                {isPicked ? " ★" : ""}
              </button>
            );
          })}
        </div>
      )}
      <div className="pair">
        <Summary s={shownSummary} name={data.unitName} />
        {!aiEnabled ? (
          <div className="box">
            <p>Gợi ý AI đang tắt.</p>
          </div>
        ) : (
          <div className="box" style={{ background: "var(--tint)" }}>
            <h3 className="row brand">
              <Sparkles />
              Gợi ý AI · Minh họa
            </h3>
            <p>
              Tham chiếu: {shownSummary.run} · Tiêu chí hiệu suất. Không tự động công bố hay chấm
              điểm.{aiConfig?.safety ? ` An toàn: ${aiConfig.safety}` : ""}
              {aiConfig?.validation ? " · Đã bật kiểm tra đầu ra." : ""}
            </p>
            {aiTemplates.length > 0 && (
              <label>
                Mẫu chỉ dẫn AI
                <select
                  value=""
                  onChange={(e) => {
                    const tpl = aiTemplates.find((t) => t.id === e.target.value);
                    if (tpl) {
                      A(tpl.body);
                      H(false);
                    }
                  }}
                >
                  <option value="">Chọn mẫu từ cấu hình AI…</option>
                  {aiTemplates.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                    </option>
                  ))}
                </select>
              </label>
            )}
            {data.aiLog?.length > 0 && (
              <details>
                <summary>Lịch sử gợi ý AI, dữ liệu demo ({data.aiLog.length})</summary>
                {data.aiLog.map((x, k) => (
                  <p key={k}>
                    {new Date(x.at).toLocaleString("vi-VN")}, lần nộp {x.attempt}, {x.decision}:{" "}
                    {x.text}
                  </p>
                ))}
              </details>
            )}
            {ai ? (
              <>
                <textarea
                  aria-label="Chỉnh sửa gợi ý"
                  rows={4}
                  value={ai}
                  onChange={(e) => A(e.target.value)}
                />
                <div className="row flex-wrap">
                  <button
                    onClick={() => {
                      logAi("Từ chối");
                      A("");
                    }}
                  >
                    Từ chối
                  </button>
                  <button
                    disabled={approved}
                    onClick={() => {
                      const nextGrade = { ...grade, feedback: (grade.feedback + " " + ai).trim() };
                      G(nextGrade);
                      update({
                        draft: nextGrade,
                        aiLog: [
                          {
                            at: new Date().toISOString(),
                            attempt: data.snapshots.length,
                            decision: "Duyệt vào nháp",
                            text: ai,
                          },
                          ...(data.aiLog || []),
                        ],
                      });
                      H(true);
                      notify("Đã lưu gợi ý AI vào nháp phản hồi");
                    }}
                  >
                    {approved ? "Đã thêm vào nháp" : "Duyệt vào nháp"}
                  </button>
                </div>
              </>
            ) : (
              <p>Đã từ chối gợi ý.</p>
            )}
            <button
              onClick={() => {
                trackAI();
                H(false);
                A(
                  ai.startsWith("Nếu")
                    ? "Vì sao nhóm chọn ba bản sao? Hãy so sánh với hai bản sao."
                    : "Nếu lưu lượng tăng gấp đôi thì sao? Hãy kiểm tra giới hạn tài nguyên tại Database.",
                );
              }}
            >
              Tạo lại gợi ý
            </button>
          </div>
        )}
      </div>
      {data.snapshots.slice(0, -1).map((s, i) => (
        <details key={i}>
          <summary>
            Lần nộp {i + 1}
            {s.grade ? " · " + total({ published: s.grade }) + "/100" : ""}
          </summary>
          <Summary s={s} name={data.unitName} />
          {s.grade && summary(s.grade)}
        </details>
      ))}
      {page === "assistant" ? (
        <>
          <label>
            Phản hồi nháp
            <textarea
              value={grade.feedback}
              onChange={(e) => patch({ feedback: e.target.value })}
            />
          </label>
          <button
            className="primary"
            onClick={() => {
              update({ draft: grade });
              go("grade");
            }}
          >
            Lưu nháp và tiếp tục chấm điểm
          </button>
        </>
      ) : (
        <>
          <h2>Tiêu chí chấm điểm</h2>
          {criteria.map((c, i) => (
            <div key={c} className="box">
              <div className="row justify-between">
                <div>
                  <h3>
                    {c} · {weights[i]}%
                  </h3>
                  <p>{desc[i]}</p>
                </div>
                <div className="w-32">
                  <Field
                    label={"Điểm / " + weights[i]}
                    type="number"
                    value={grade.scores[i]}
                    onChange={(e) =>
                      patch({
                        scores: grade.scores.map((v, j) =>
                          j === i ? Math.min(weights[i], Math.max(0, +e.target.value)) : v,
                        ),
                      })
                    }
                  />
                </div>
              </div>
              <Field
                label="Nhận xét"
                value={grade.comments[i]}
                onChange={(e) =>
                  patch({ comments: grade.comments.map((v, j) => (j === i ? e.target.value : v)) })
                }
              />
            </div>
          ))}
          <label>
            Phản hồi
            <textarea
              value={grade.feedback}
              onChange={(e) => patch({ feedback: e.target.value })}
            />
          </label>
          {[
            ["strengths", "Điểm mạnh"],
            ["weaknesses", "Điểm yếu"],
            ["suggestions", "Đề xuất"],
          ].map(([k, t]) => (
            <label key={k}>
              {t}
              <textarea value={grade[k] || ""} onChange={(e) => patch({ [k]: e.target.value })} />
            </label>
          ))}
          {gradingGroupObj && (
            <InstructorContributionPanel
              group={gradingGroupObj}
              demoRealName={demoRealName}
              groupScore={score(grade)}
              value={grade.memberGrading}
              onChange={(memberGrading) => patch({ memberGrading })}
            />
          )}
          {summary(grade)}
          <div className="row flex-wrap">
            {["Lưu nháp", "Chia sẻ phản hồi riêng", "Công bố điểm"].map((t, i) => (
              <button
                className={i === 2 ? "primary" : ""}
                key={t}
                disabled={i === 1 && !privateText}
                onClick={() => M(t)}
              >
                {t === "Công bố điểm" && data.published ? "Điều chỉnh & công bố lại" : t}
              </button>
            ))}
          </div>
          <h3>Lịch sử đánh giá</h3>
          <Table
            heads="Lần|Hành động|Điểm|Người thực hiện|Thời gian|Từng tiêu chí"
            rows={data.history.map((r) => [...r, "—", "—", "—"].slice(0, 6))}
          />
          {(data.gradeVersions || []).length > 0 && (
            <details>
              <summary>Lịch sử phiên bản điểm ({data.gradeVersions.length})</summary>
              <Table
                heads="Phiên bản|Trạng thái|Tổng điểm|Người chấm|Thời gian|Lý do điều chỉnh"
                rows={data.gradeVersions.map((gv) => [
                  "v" + gv.versionNo,
                  gv.status,
                  gv.total + "/100",
                  gv.actor,
                  new Date(gv.at).toLocaleString("vi-VN"),
                  gv.reason || "—",
                ])}
              />
            </details>
          )}
          {dialog && (
            <Modal
              title={
                dialog === "Công bố điểm" && data.published ? "Điều chỉnh & công bố lại" : dialog
              }
              close={() => {
                M("");
                setCorrectionReason("");
              }}
            >
              <p>
                {dialog === "Công bố điểm"
                  ? grade.memberGrading?.mode === "individual"
                    ? `Công bố điểm nhóm ${score(grade)}/100 kèm điểm cá nhân cho từng thành viên của ${data.unitName || "nhóm"}?`
                    : `Chia sẻ ${score(grade)}/100 (đồng điểm cho cả nhóm) và nhận xét với ${data.unitName || "nhóm"}?`
                  : dialog === "Lưu nháp"
                    ? "Chỉ giảng viên xem được bản nháp. Trạng thái sẽ giữ ở Đang chấm."
                    : `Chỉ gửi phản hồi (kèm điểm mạnh, điểm yếu, đề xuất nếu có) cho ${data.unitName || "nhóm"}, không công bố điểm.`}
              </p>
              {dialog === "Công bố điểm" && grade.memberGrading?.mode === "individual" && (
                <div className="box">
                  {computeContributionRows(gradingGroupObj, demoRealName, score(grade)).map((r) => (
                    <p key={r.name}>
                      <strong>{r.name}:</strong>{" "}
                      {grade.memberGrading.scores?.[r.name] ?? r.suggested}/100 (hệ số{" "}
                      {r.factor.toFixed(2)}×)
                    </p>
                  ))}
                </div>
              )}
              {dialog === "Công bố điểm" && score(grade) === 0 && (
                <p className="amber" role="alert">
                  Cảnh báo: tổng điểm đang là 0/100. Hãy kiểm tra lại trước khi xác nhận công bố.
                </p>
              )}
              {dialog === "Công bố điểm" && data.published && (
                <label>
                  Lý do điều chỉnh điểm *
                  <textarea
                    required
                    rows={2}
                    placeholder="Ghi rõ lý do sửa điểm đã công bố…"
                    value={correctionReason}
                    onChange={(e) => setCorrectionReason(e.target.value)}
                  />
                </label>
              )}
              <button
                className="primary"
                disabled={dialog === "Công bố điểm" && !!data.published && !correctionReason.trim()}
                onClick={() => {
                  const isCorrection = dialog === "Công bố điểm" && !!data.published;
                  const prevVersions = data.gradeVersions || [];
                  const nextVersions =
                    dialog === "Công bố điểm"
                      ? [
                          {
                            versionNo: prevVersions.length + 1,
                            status: "PUBLISHED",
                            total: score(grade),
                            scores: grade.scores,
                            memberGrading: grade.memberGrading,
                            actor: actorName,
                            at: new Date().toISOString(),
                            reason: isCorrection ? correctionReason.trim() : "Công bố lần đầu",
                          },
                          ...prevVersions.map((gv) =>
                            gv.status === "PUBLISHED" ? { ...gv, status: "SUPERSEDED" } : gv,
                          ),
                        ]
                      : prevVersions;
                  update({
                    draft: grade,
                    ...(dialog === "Lưu nháp"
                      ? { review: { status: "Đang chấm" } }
                      : dialog === "Công bố điểm"
                        ? { review: null }
                        : {}),
                    ...(dialog === "Công bố điểm"
                      ? { published: grade, private: null, gradeVersions: nextVersions }
                      : dialog === "Lưu nháp"
                        ? {}
                        : { private: privateText }),
                    history: [
                      ...data.history,
                      [
                        data.history.length + 1,
                        isCorrection ? `Điều chỉnh điểm (${correctionReason.trim()})` : dialog,
                        score(grade) + "/100",
                        actorName,
                        new Date().toLocaleString("vi-VN"),
                        grade.scores.join(" / "),
                      ],
                    ],
                  });
                  notify("Đã xác nhận: " + (isCorrection ? "Điều chỉnh & công bố lại" : dialog));
                  setCorrectionReason("");
                  M("");
                }}
              >
                Xác nhận
              </button>
            </Modal>
          )}
        </>
      )}
    </>
  );
}
