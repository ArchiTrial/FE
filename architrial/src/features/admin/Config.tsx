import { useState } from "react";
import { History, Download } from "lucide-react";
import { Modal } from "@/components/ui";
import { uid, now, simulation, settings } from "@/lib/model";
import { Choices, Grid, Detail, Fields, Flag, Confirm, date, csv } from "@/components/DataGrid";
import { configSchema, systemSchema, aiSchema, details, validateSim } from "./configSchemas";
import Collection from "./Collection";

export { validateSim };

function Config({ ctx, field }) {
  const { system, account, commit, page, can } = ctx;
  const sim = field === "simulation";
  const general = field === "settings";
  const schema = sim ? configSchema : general ? systemSchema : aiSchema;
  const current = system[field];
  const [d, setD] = useState(current);
  const [issue, setIssue] = useState("");
  const [mode, setMode] = useState("");
  const [target, setTarget] = useState<any>(null);
  const history = system.versions.filter((h) => h.field === field);

  const validate = (v) =>
    sim ? validateSim(v, system.settings) : general ? validateSim(system.simulation, v, true) : "";

  function save(v, action) {
    if (action === "Khôi phục bản sao lưu" && v?.settings) {
      const version = {
        field: "settings",
        before: system.settings,
        after: v.settings,
        actor: account.name,
        time: now(),
        version: history.length + 1,
      };
      commit(
        {
          settings: v.settings,
          simulation: v.simulation || system.simulation,
          ai: v.ai || system.ai,
          catalog: v.catalog || system.catalog,
          permissions: v.permissions || system.permissions,
          scenarios: v.scenarios || system.scenarios,
          templates: v.templates || system.templates,
          versions: [version, ...system.versions],
        },
        action,
        "v" + version.version,
        "Toàn bộ cấu hình nền tảng",
      );
      setD(v.settings);
      setMode("");
      setIssue("");
      return;
    }
    const version = {
      field,
      before: current,
      after: v,
      actor: account.name,
      time: now(),
      version: history.length + 1,
    };
    commit(
      { [field]: v, versions: [version, ...system.versions] },
      action,
      "v" + version.version,
      details(schema, v)
        .filter(([l, value]) =>
          details(schema, current).some(([label, old]) => label === l && old !== value),
        )
        .map(([l]) => l)
        .join(", "),
    );
    setD(v);
    setMode("");
    setIssue("");
  }

  function ask(v, action) {
    const problem = validate(action === "Khôi phục bản sao lưu" && v?.settings ? v.settings : v);
    if (problem) {
      setIssue(problem);
      return;
    }
    setTarget(v);
    setMode(action);
  }

  return (
    <>
      <form
        className="box"
        onSubmit={(e) => {
          e.preventDefault();
          if ((e.nativeEvent as SubmitEvent).submitter?.getAttribute("value") === "test") {
            setIssue(validate(d) || "Hợp lệ · Bộ máy mô phỏng có đủ tài nguyên theo hạn mức.");
            return;
          }
          ask(d, "Lưu cấu hình");
        }}
      >
        <Fields
          data={d}
          set={(v) => {
            setD(v);
            setIssue("");
          }}
          schema={schema}
          locked={field === "ai" ? ["review"] : []}
        />
        {general && (
          <small className="muted">
            Lưu ý: Tên nền tảng, bảo trì, giới hạn tệp, thời hạn phiên, đăng ký, 2FA và hạn mức
            CPU/RAM/thời lượng đều được áp dụng trực tiếp. Cài đặt gửi email thật cần backend.
          </small>
        )}
        {issue && (
          <p className={issue.startsWith("Hợp lệ") ? "green" : "red"} role="alert">
            {issue}
          </p>
        )}
        <div className="row flex-wrap justify-end">
          {sim && <button value="test">Kiểm tra cấu hình</button>}
          <button
            type="button"
            disabled={!can(page, 3)}
            onClick={() =>
              setD(
                sim
                  ? simulation
                  : general
                    ? settings
                    : {
                        enabled: true,
                        suggestions: true,
                        review: true,
                        safety: "Không cung cấp thông tin cá nhân.",
                        validation: true,
                      },
              )
            }
          >
            Đặt lại mặc định
          </button>
          <button
            className="primary"
            disabled={!can(page, 3) || JSON.stringify(d) === JSON.stringify(current)}
          >
            Lưu thay đổi
          </button>
        </div>
      </form>

      <h2 className="row">
        <History />
        Lịch sử thay đổi
      </h2>
      <Grid
        heads="Phiên bản|Người thay đổi|Thời gian|Thao tác"
        rows={history}
        cells={(h) => [
          "v" + h.version,
          h.actor,
          date(h.time),
          <button
            onClick={() => {
              setTarget(h);
              setMode("Chi tiết thay đổi");
            }}
          >
            Xem thay đổi
          </button>,
        ]}
      />

      {general && (
        <>
          <div className="row justify-between">
            <h2>Sao lưu cấu hình</h2>
            <button
              disabled={!can(page, 7)}
              onClick={() => {
                const b = {
                  id: uid("BK"),
                  actor: account.name,
                  time: now(),
                  scope: "Toàn bộ cấu hình",
                  data: current,
                  snapshot: {
                    settings: system.settings,
                    simulation: system.simulation,
                    ai: system.ai,
                    catalog: system.catalog,
                    permissions: system.permissions,
                    scenarios: system.scenarios,
                    templates: system.templates,
                  },
                };
                commit(
                  { backups: [b, ...system.backups] },
                  "Tạo bản sao lưu",
                  b.id,
                  "Cài đặt, mô phỏng, AI, danh mục, phân quyền, kịch bản, mẫu chỉ dẫn",
                );
              }}
            >
              Tạo bản sao lưu
            </button>
          </div>
          <Grid
            heads="Mã|Phạm vi|Người tạo|Thời gian|Thao tác"
            rows={system.backups}
            cells={(b) => [
              b.id,
              b.scope || "Cài đặt chung",
              b.actor,
              date(b.time),
              <button
                disabled={!can(page, 7)}
                onClick={() => ask(b.snapshot || b.data, "Khôi phục bản sao lưu")}
              >
                Khôi phục
              </button>,
            ]}
          />
        </>
      )}

      {mode === "Chi tiết thay đổi" ? (
        <Modal title={mode} close={() => setMode("")}>
          <Detail
            rows={schema
              .filter(([k]) => k && target.before[k] !== target.after[k])
              .map(([k, l]) => [l, `${target.before[k]} → ${target.after[k]}`])}
          />
          <button
            disabled={!can(page, 3)}
            onClick={() => {
              setMode("");
              ask(target.before, "Hoàn tác cấu hình");
            }}
          >
            Quay lại trước v{target.version}
          </button>
        </Modal>
      ) : (
        mode && (
          <Confirm title={mode} ok={() => save(target, mode)} close={() => setMode("")}>
            {target?.settings ? (
              <p>
                Khôi phục toàn bộ cấu hình (cài đặt chung, mô phỏng, AI, danh mục thành phần, phân
                quyền, kịch bản và mẫu chỉ dẫn) từ bản sao lưu?
              </p>
            ) : (
              <p>Các thay đổi sau sẽ áp dụng cho toàn hệ thống.</p>
            )}
            <Detail
              rows={schema
                .filter(
                  ([k]) => k && current[k] !== (target?.settings ? target.settings[k] : target[k]),
                )
                .map(([k, l]) => [
                  l,
                  `${current[k]} → ${target?.settings ? target.settings[k] : target[k]}`,
                ])}
            />
          </Confirm>
        )
      )}
    </>
  );
}

export function Configuration(ctx) {
  const { page, system, can, account, log } = ctx;
  const [tab, setTab] = useState(0);

  if (page === "catalog") return <Collection ctx={ctx} field="catalog" />;
  if (page === "system") return <Config ctx={ctx} field="settings" />;
  if (page === "simulation")
    return (
      <>
        <Choices items={["Cấu hình & lịch sử", "Kịch bản"]} value={tab} set={setTab} />
        {tab ? <Collection ctx={ctx} field="scenarios" /> : <Config ctx={ctx} field="simulation" />}
      </>
    );

  return (
    <>
      <Choices
        items={["Nhà cung cấp", "Cài đặt", "Mẫu chỉ dẫn", "Sử dụng & nhật ký"]}
        value={tab}
        set={setTab}
      />
      {tab === 3 ? (
        <>
          <h2>
            {system.requests.length} yêu cầu · {system.requests.reduce((s, r) => s + r.tokens, 0)}{" "}
            token
          </h2>
          <Grid
            heads="Thời gian|Nhà cung cấp|Mô hình|Tác vụ|Token|Kết quả|Chi tiết"
            dates="time"
            rows={system.requests}
            search={(r) => [r.name, r.model, r.action, r.result, r.detail].join(" ")}
            filters={{
              name: ["Nhà cung cấp", [...new Set(system.requests.map((r) => r.name))]],
              result: ["Kết quả", ["Thành công", "Thất bại"]],
            }}
            cells={(r) => [
              date(r.time),
              r.name,
              r.model,
              r.action,
              r.tokens,
              <Flag value={r.result} />,
              r.detail || "—",
            ]}
          >
            {(data) => (
              <div className="row justify-end">
                <button
                  disabled={!can("ai", 6) || !data.length}
                  onClick={() => {
                    csv("ai-usage", [
                      [
                        "Thời gian",
                        "Nhà cung cấp",
                        "Mô hình",
                        "Tác vụ",
                        "Token",
                        "Kết quả",
                        "Chi tiết",
                      ],
                      ...data.map((r) => [
                        date(r.time),
                        r.name,
                        r.model,
                        r.action,
                        r.tokens,
                        r.result,
                        r.detail || "",
                      ]),
                    ]);
                    log(account, "Xuất CSV", "ai", data.length + " yêu cầu");
                  }}
                >
                  <Download />
                  Xuất CSV
                </button>
              </div>
            )}
          </Grid>
        </>
      ) : tab === 1 ? (
        <Config ctx={ctx} field="ai" />
      ) : (
        <Collection key={tab} ctx={ctx} field={tab === 2 ? "templates" : "providers"} />
      )}
    </>
  );
}
