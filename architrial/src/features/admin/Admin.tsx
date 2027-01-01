import { menus } from "@/lib/access";
import Dashboard from "./Dashboard";
import Users from "./Users";
import Roles from "./Roles";
import { Configuration } from "./Config";
import Reports from "./Reports";
import Logs from "./Logs";
import Health from "./Health";
import "./admin.css";

const pages = {
  home: Dashboard,
  users: Users,
  roles: Roles,
  catalog: Configuration,
  simulation: Configuration,
  system: Configuration,
  ai: Configuration,
  reports: Reports,
  logs: Logs,
  health: Health,
};

export default function Admin(props) {
  const { account, page, setSystem, log, notify } = props;
  const Page = pages[page];

  function commit(patch, action, target, details = "") {
    setSystem((prev) => ({ ...prev, ...patch }));
    log(account, action, page, target, details);
    notify(action + " thành công");
  }

  return (
    <div className="page ad">
      {page !== "home" && <h1>{menus[2].find((m) => m[0] === page)?.[1]}</h1>}
      <Page {...props} commit={commit} />
    </div>
  );
}
