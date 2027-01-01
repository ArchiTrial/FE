import { useState } from "react";
import { ShieldCheck } from "lucide-react";
import { roles } from "@/lib/access";
import { Badge } from "@/components/ui";
import { actions, modules, policy, now, stateOf, status } from "@/lib/model";
import { Detail, date, Confirm } from "@/components/DataGrid";
import Users from "./Users";

export const ROLE_SCOPES = [
  "Chỉ dữ liệu được chia sẻ và không gian của bản thân.",
  "Trong các lớp được phân công giảng dạy.",
  "Quản lý vận hành, không có quyền mặc định xem nội dung học tập riêng tư.",
];

export const permissionList = (rights) =>
  Object.entries(rights)
    .filter(([, v]) => v)
    .map(([k, v]) => [
      modules[k],
      String(v)
        .split("")
        .map((n) => actions[Number(n)])
        .join(" · "),
    ]);

function PermissionMatrix({ i, draft, setDraft, can }) {
  return (
    <div className="tablewrap">
      <table>
        <thead>
          <tr>
            <th>Phân hệ</th>
            {actions.map((a) => (
              <th key={a}>{a}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {Object.entries(modules).map(([key, label]) => (
            <tr key={key}>
              <td>{label}</td>
              {actions.map((act, j) => {
                const value = draft[i][key] || "";
                const checked = value.includes(String(j));
                const locked =
                  !can("roles", 3) ||
                  !policy[i][key]?.includes(String(j)) ||
                  (i === 2 && (key === "roles" || j === 0));
                return (
                  <td key={act}>
                    <input
                      aria-label={label + " · " + act}
                      type="checkbox"
                      checked={checked}
                      disabled={locked}
                      onChange={() =>
                        setDraft(
                          draft.map((d, k) =>
                            k === i
                              ? {
                                  ...d,
                                  [key]: checked
                                    ? value.replace(String(j), "")
                                    : (value + j).split("").sort().join(""),
                                }
                              : d,
                          ),
                        )
                      }
                    />
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default function Roles(ctx) {
  const { accounts, system, commit, can } = ctx;
  const [roleIdx, setRoleIdx] = useState(2);
  const [draft, setDraft] = useState(system.permissions);
  const [confirmSave, setConfirmSave] = useState(false);

  return (
    <>
      <div className="ad-cards">
        {roles.map((r, j) => (
          <section key={r} className={`box ad-roleCard-${j} ` + (roleIdx === j ? "ad-active" : "")}>
            <div className="row justify-between">
              <h3>{r}</h3>
              <Badge tone={`ad-roleBadge-${j}`}>Hệ thống</Badge>
            </div>
            <p>{ROLE_SCOPES[j]}</p>
            <strong>
              {accounts.filter((u) => u.role === j && stateOf(u) !== status[3]).length} tài khoản
            </strong>
            <small>{date(system.changed[j])}</small>
            <details>
              <summary>Quyền hiện tại</summary>
              <Detail rows={permissionList(system.permissions[j])} />
            </details>
            <button onClick={() => setRoleIdx(j)}>Xem ma trận</button>
          </section>
        ))}
      </div>

      <h2>Ma trận quyền · {roles[roleIdx]}</h2>
      <p>
        Ô bị khóa nằm ngoài phạm vi vai trò hoặc là quyền cốt lõi của Admin. Phân hệ{" "}
        <strong>Điểm</strong> bao gồm cả quản lý Rubric. Không thể xóa vai trò hệ thống.
      </p>

      <PermissionMatrix i={roleIdx} draft={draft} setDraft={setDraft} can={can} />

      <div className="row">
        <button
          disabled={!can("roles", 3)}
          onClick={() => setDraft(draft.map((d, j) => (roleIdx === j ? policy[j] : d)))}
        >
          Đặt lại mặc định
        </button>
        <button
          className="primary"
          disabled={
            !can("roles", 3) || JSON.stringify(draft) === JSON.stringify(system.permissions)
          }
          onClick={() => setConfirmSave(true)}
        >
          <ShieldCheck />
          Lưu thay đổi
        </button>
      </div>

      {confirmSave && (
        <Confirm
          title="Thay đổi quyền truy cập"
          close={() => setConfirmSave(false)}
          ok={() => {
            commit(
              {
                permissions: draft,
                changed: draft.map((d, j) =>
                  d === system.permissions[j] ? system.changed[j] : now(),
                ),
              },
              "Thay đổi quyền",
              roles.filter((_, j) => draft[j] !== system.permissions[j]).join(", "),
            );
            setConfirmSave(false);
          }}
        >
          Quyền mới sẽ áp dụng cho mọi tài khoản thuộc các vai trò đã sửa. Hãy kiểm tra quyền quản
          lý và xuất dữ liệu.
        </Confirm>
      )}

      <h2>Gán vai trò</h2>
      <Users {...ctx} />
    </>
  );
}
