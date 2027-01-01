import { useState } from "react";
import { Download } from "lucide-react";
import { Modal } from "@/components/ui";
import { modules } from "@/lib/model";
import { Detail, Grid, date, csv } from "@/components/DataGrid";

const LOG_HEADS = "Mã log|Người thực hiện|Thao tác|Phân hệ|Đối tượng|Thời gian|Kết quả|IP";
const rowValues = (r) => [
  r.id,
  r.actor,
  r.action,
  r.label,
  r.target,
  date(r.time),
  r.result,
  r.ip,
];

export default function Logs({ system, can, account, log, filter }) {
  const [item, setItem] = useState<any>(null);
  const logs = system.logs.map((r) => ({ ...r, label: modules[r.module] || r.module }));
  const options = (k) => [...new Set(logs.map((l) => l[k]))];

  return (
    <>
      <Grid
        heads={LOG_HEADS}
        rows={logs}
        search={(r) => [...rowValues(r), r.details].join(" ")}
        dates="time"
        initial={filter}
        filters={{
          actor: ["Người thực hiện", options("actor")],
          label: ["Phân hệ", options("label")],
          action: ["Thao tác", options("action")],
          result: ["Kết quả", options("result")],
        }}
        cells={rowValues}
        open={can("logs", 2) ? setItem : null}
      >
        {(data) => (
          <div className="row justify-between">
            <p>Nhật ký chỉ đọc · IP mô phỏng</p>
            <button
              disabled={!can("logs", 6) || !data.length}
              onClick={() => {
                csv("audit", [
                  LOG_HEADS.split("|").concat("Chi tiết"),
                  ...data.map((l) => [...rowValues(l), l.details]),
                ]);
                log(account, "Xuất CSV", "logs", data.length + " sự kiện");
              }}
            >
              <Download />
              Xuất CSV
            </button>
          </div>
        )}
      </Grid>

      {item && (
        <Modal title="Chi tiết nhật ký" close={() => setItem(null)}>
          <Detail
            rows={[
              ...LOG_HEADS.split("|").map((h, i) => [h, rowValues(item)[i]]),
              ["Mã người thực hiện", item.actorId],
              ["Chi tiết", item.details],
            ]}
          />
        </Modal>
      )}
    </>
  );
}
