import { useEffect, useMemo, useRef, useState } from "react";
import {
  Camera,
  Copy,
  Download,
  Link2,
  QrCode,
  RefreshCw,
  ShieldX,
  Upload,
} from "lucide-react";
import { Badge, Modal } from "@/components/ui";
import { downloadQRPng, encodeQR } from "@/lib/qr";

const TTL_OPTIONS: [string, number][] = [
  ["5 phút", 5],
  ["15 phút", 15],
  ["30 phút", 30],
  ["1 giờ", 60],
  ["24 giờ", 1440],
  ["Không giới hạn", 0],
];

export function generateOtp(): string {
  const n = crypto.getRandomValues(new Uint32Array(1))[0] % 1000000;
  return String(n).padStart(6, "0");
}

export function normalizeOtp(raw: string): string {
  return String(raw || "")
    .replace(/[\s-]+/g, "")
    .toUpperCase();
}

export function formatOtp(otp?: string): string {
  const clean = String(otp || "").replace(/\D/g, "");
  if (clean.length === 6) return clean.slice(0, 3) + " " + clean.slice(3);
  return String(otp || "");
}

export function parseJoinPayload(raw: string): { code?: string; otp?: string; legacy?: string } {
  const text = String(raw || "").trim();
  if (!text) return {};
  // Direct URL: https://host/student/class?code=SE1845&otp=482915
  try {
    const url = new URL(text);
    const otp = url.searchParams.get("otp") || url.searchParams.get("token") || "";
    const code = url.searchParams.get("code") || "";
    if (otp || code) return { code: code.toUpperCase(), otp: normalizeOtp(otp) };
  } catch {
    // Not an absolute URL
  }
  // Query-like fragment or relative link
  if (text.includes("otp=") || text.includes("code=")) {
    const qs = text.slice(text.indexOf("?") + 1);
    const params = new URLSearchParams(qs);
    const otp = params.get("otp") || "";
    const code = params.get("code") || "";
    if (otp || code) return { code: code.toUpperCase(), otp: normalizeOtp(otp) };
  }
  // Payload format: ARCHITRIAL|SE1845|482915
  if (text.toUpperCase().startsWith("ARCHITRIAL|")) {
    const [, code = "", otp = ""] = text.split("|");
    return { code: code.toUpperCase(), otp: normalizeOtp(otp) };
  }
  // Plain 6-digit OTP (with optional space/dash)
  const digits = normalizeOtp(text);
  if (/^\d{6}$/.test(digits)) return { otp: digits };
  return { legacy: text.toUpperCase() };
}

export function buildJoinUrl(classCode: string, otp: string): string {
  const origin =
    typeof window !== "undefined" && window.location?.origin
      ? window.location.origin
      : "http://localhost:8443";
  return `${origin}/student/class?code=${encodeURIComponent(classCode)}&otp=${encodeURIComponent(otp)}`;
}

function formatLeft(expiresAt?: string, tick = 0): string {
  if (!expiresAt) return "Không giới hạn thời gian";
  void tick;
  const ms = new Date(expiresAt).getTime() - Date.now();
  if (!Number.isFinite(ms) || ms <= 0) return "Đã hết hạn";
  const totalSec = Math.ceil(ms / 1000);
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  if (h > 0) return `Còn ${h} giờ ${String(m).padStart(2, "0")} phút`;
  return `Còn ${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export function QRCodeSvg({ value, size = 220 }: { value: string; size?: number }) {
  const matrix = useMemo(() => encodeQR(value), [value]);
  const n = matrix.length;
  const quiet = 3;
  const view = n + quiet * 2;
  return (
    <svg
      role="img"
      aria-label="Mã QR tham gia lớp học"
      width={size}
      height={size}
      viewBox={`0 0 ${view} ${view}`}
      className="qrSvgBox"
    >
      <rect width={view} height={view} fill="#ffffff" rx={0.8} />
      {matrix.map((row, r) =>
        row.map((dark, c) =>
          dark ? (
            <rect
              key={`${r}-${c}`}
              x={c + quiet}
              y={r + quiet}
              width={1.04}
              height={1.04}
              fill="#0f172a"
            />
          ) : null,
        ),
      )}
    </svg>
  );
}

export function GenerateJoinCodeModal({
  classItem,
  meta,
  onSave,
  close,
  notify,
}: {
  classItem: { code: string; name: string; enrollCode: string };
  meta: any;
  onSave: (patch: any) => void;
  close: () => void;
  notify: (msg: string) => void;
}) {
  const [ttlMin, setTtlMin] = useState<number>(meta?.enrollOtpTtlMin ?? 15);
  const [maxUses, setMaxUses] = useState<number>(meta?.enrollOtpMax ?? meta?.enrollMax ?? 50);
  const [tick, setTick] = useState(0);

  const otp: string = meta?.enrollOtp || "";
  const expiresAt: string = meta?.enrollOtpExpiresAt || "";
  const used: number = meta?.enrollOtpUsed || 0;
  const limit: number = meta?.enrollOtpMax || maxUses;
  const expired = !!expiresAt && new Date(expiresAt).getTime() <= Date.now();
  const exhausted = !!limit && used >= limit;
  const active = !!otp && !expired && !exhausted;
  const joinUrl = otp ? buildJoinUrl(classItem.code, otp) : "";

  useEffect(() => {
    if (!expiresAt || expired) return;
    const t = window.setInterval(() => setTick((v) => v + 1), 1000);
    return () => clearInterval(t);
  }, [expiresAt, expired]);

  const issueNew = () => {
    const safeMax = Math.max(1, Math.min(500, Math.round(Number(maxUses) || 50)));
    const nextOtp = generateOtp();
    const nowIso = new Date().toISOString();
    const nextExp = ttlMin > 0 ? new Date(Date.now() + ttlMin * 60000).toISOString() : "";
    onSave({
      enrollOtp: nextOtp,
      enrollOtpCreatedAt: nowIso,
      enrollOtpExpiresAt: nextExp,
      enrollOtpTtlMin: ttlMin,
      enrollOtpMax: safeMax,
      enrollOtpUsed: 0,
    });
    notify(`Đã tạo mã OTP mới: ${formatOtp(nextOtp)}`);
  };

  const revoke = () => {
    onSave({
      enrollOtp: "",
      enrollOtpExpiresAt: "",
      enrollOtpUsed: 0,
    });
    notify("Đã thu hồi mã QR và OTP");
  };

  const copyText = (text: string, label: string) => {
    navigator.clipboard?.writeText(text).catch(() => {});
    notify(label);
  };

  return (
    <Modal title={`Mã QR & OTP vào lớp · ${classItem.code}`} close={close}>
      <div className="qrModalGrid">
        <div className="qrPreviewPanel">
          {otp ? (
            <>
              <div className={"qrFrame " + (!active ? "qrDimmed" : "")}>
                <QRCodeSvg value={joinUrl} size={220} />
              </div>
              <div className="qrOtpDisplay">
                <small className="muted">Mã OTP 6 số</small>
                <strong className="qrOtpCode">{formatOtp(otp)}</strong>
                <div className="row flex-wrap justify-center">
                  <Badge tone={active ? "green" : expired || exhausted ? "red" : "slate"}>
                    {expired ? "Đã hết hạn" : exhausted ? "Đã hết lượt" : formatLeft(expiresAt, tick)}
                  </Badge>
                  <Badge tone="blue">
                    Đã dùng {used}/{limit}
                  </Badge>
                </div>
              </div>
              <div className="row flex-wrap justify-center">
                <button
                  type="button"
                  onClick={() => copyText(otp, "Đã sao chép mã OTP")}
                >
                  <Copy size={14} />
                  Sao chép OTP
                </button>
                <button
                  type="button"
                  onClick={() => copyText(joinUrl, "Đã sao chép liên kết mời")}
                >
                  <Link2 size={14} />
                  Sao chép link
                </button>
                <button
                  type="button"
                  disabled={!active}
                  onClick={() =>
                    downloadQRPng(joinUrl, `qr-${classItem.code}-${otp}.png`, {
                      title: classItem.name,
                      code: classItem.code,
                      otp: formatOtp(otp),
                      note: expiresAt
                        ? `Hết hạn: ${new Date(expiresAt).toLocaleString("vi-VN")}`
                        : "Không giới hạn thời gian",
                    })
                  }
                >
                  <Download size={14} />
                  Tải ảnh QR
                </button>
              </div>
            </>
          ) : (
            <div className="qrEmptyState">
              <QrCode size={48} className="muted" />
              <strong>Chưa có mã QR / OTP đang hoạt động</strong>
              <p className="muted">
                Chọn thời hạn và số lượt dùng rồi bấm “Tạo mã” để sinh mã QR và OTP cho sinh viên
                quét hoặc nhập tại trang lớp học.
              </p>
            </div>
          )}
        </div>

        <div className="stack">
          <div className="box stack">
            <strong>Cấu hình mã mới</strong>
            <label>
              Thời hạn hiệu lực
              <select value={ttlMin} onChange={(e) => setTtlMin(Number(e.target.value))}>
                {TTL_OPTIONS.map(([label, min]) => (
                  <option key={min} value={min}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Số lượt tham gia tối đa
              <input
                type="number"
                min={1}
                max={500}
                value={maxUses}
                onChange={(e) => setMaxUses(Number(e.target.value))}
              />
            </label>
            <div className="row flex-wrap">
              <button type="button" className="primary" onClick={issueNew}>
                <RefreshCw size={15} />
                {otp ? "Tạo mã mới" : "Tạo mã QR & OTP"}
              </button>
              {otp && (
                <button type="button" className="danger" onClick={revoke}>
                  <ShieldX size={15} />
                  Thu hồi mã
                </button>
              )}
            </div>
          </div>

          <div className="box stack">
            <small className="muted">
              <strong>Lưu ý:</strong> Khi tạo mã mới, mã OTP và QR cũ sẽ bị vô hiệu hóa ngay.
            </small>
            <small className="muted">
              Mã ghi danh cố định cũ: <code>{classItem.enrollCode}</code> (vẫn dùng được nếu sinh
              viên nhập tay).
            </small>
          </div>
        </div>
      </div>
    </Modal>
  );
}

export function ScanJoinQrModal({
  onResult,
  close,
}: {
  onResult: (raw: string) => void;
  close: () => void;
}) {
  const [tab, setTab] = useState<"camera" | "upload" | "paste">("camera");
  const [paste, setPaste] = useState("");
  const [status, setStatus] = useState("");
  const [camActive, setCamActive] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const timerRef = useRef<number>(0);

  const stopCamera = () => {
    window.clearInterval(timerRef.current);
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setCamActive(false);
  };

  useEffect(() => {
    if (tab !== "camera") {
      stopCamera();
      return;
    }
    let cancelled = false;
    const start = async () => {
      const hasMedia = !!navigator.mediaDevices?.getUserMedia;
      const Detector = (window as any).BarcodeDetector;
      if (!hasMedia) {
        setStatus("Trình duyệt không hỗ trợ truy cập camera. Hãy dùng tab Tải ảnh QR hoặc Dán mã.");
        return;
      }
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: "environment" },
        });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => {});
        }
        setCamActive(true);
        if (!Detector) {
          setStatus(
            "Camera đã mở nhưng trình duyệt này chưa hỗ trợ đọc QR tự động (BarcodeDetector). Bạn có thể quét bằng điện thoại hoặc dán mã / link ở tab bên cạnh.",
          );
          return;
        }
        setStatus("Hướng camera về phía mã QR của giảng viên…");
        const detector = new Detector({ formats: ["qr_code"] });
        timerRef.current = window.setInterval(async () => {
          if (!videoRef.current || videoRef.current.readyState < 2) return;
          try {
            const found = await detector.detect(videoRef.current);
            if (found?.[0]?.rawValue) {
              stopCamera();
              onResult(found[0].rawValue);
            }
          } catch {
            // Keep scanning
          }
        }, 450);
      } catch {
        setStatus(
          "Không mở được camera (chưa cấp quyền hoặc máy không có camera). Hãy dùng tab Tải ảnh QR hoặc Dán mã.",
        );
      }
    };
    start();
    return () => {
      cancelled = true;
      stopCamera();
    };
  }, [tab]);

  const handleImage = async (file?: File) => {
    if (!file) return;
    const Detector = (window as any).BarcodeDetector;
    if (!Detector) {
      setStatus(
        "Trình duyệt này chưa hỗ trợ quét ảnh QR trực tiếp (BarcodeDetector). Vui lòng dùng điện thoại quét ảnh hoặc nhập mã OTP 6 số.",
      );
      return;
    }
    try {
      const bitmap = await createImageBitmap(file);
      const detector = new Detector({ formats: ["qr_code"] });
      const found = await detector.detect(bitmap);
      bitmap.close?.();
      if (found?.[0]?.rawValue) {
        onResult(found[0].rawValue);
      } else {
        setStatus("Không tìm thấy mã QR hợp lệ trong ảnh đã chọn.");
      }
    } catch {
      setStatus("Không đọc được ảnh này. Vui lòng thử ảnh PNG/JPG khác hoặc nhập OTP.");
    }
  };

  return (
    <Modal title="Quét mã QR tham gia lớp" close={close}>
      <div className="tabs row" role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={tab === "camera"}
          className={tab === "camera" ? "selected" : ""}
          onClick={() => {
            setStatus("");
            setTab("camera");
          }}
        >
          <Camera size={15} />
          Camera
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === "upload"}
          className={tab === "upload" ? "selected" : ""}
          onClick={() => {
            setStatus("");
            setTab("upload");
          }}
        >
          <Upload size={15} />
          Tải ảnh QR
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === "paste"}
          className={tab === "paste" ? "selected" : ""}
          onClick={() => {
            setStatus("");
            setTab("paste");
          }}
        >
          <Link2 size={15} />
          Dán link / OTP
        </button>
      </div>

      {tab === "camera" && (
        <div className="stack">
          <div className="qrScannerBox">
            <video ref={videoRef} playsInline muted className={camActive ? "" : "hidden"} />
            {!camActive && <QrCode size={52} className="muted" />}
            <span className="qrCorner tl" />
            <span className="qrCorner tr" />
            <span className="qrCorner bl" />
            <span className="qrCorner br" />
          </div>
          {status && <p className="muted">{status}</p>}
        </div>
      )}

      {tab === "upload" && (
        <div className="stack">
          <label className="qrUploadZone">
            <Upload size={28} />
            <strong>Chọn ảnh mã QR từ máy tính</strong>
            <span className="muted">Hỗ trợ PNG, JPG, WEBP</span>
            <input
              type="file"
              accept="image/*"
              hidden
              onChange={(e) => {
                handleImage(e.target.files?.[0]);
                e.target.value = "";
              }}
            />
          </label>
          {status && <p className="amber">{status}</p>}
        </div>
      )}

      {tab === "paste" && (
        <form
          className="stack"
          onSubmit={(e) => {
            e.preventDefault();
            if (!paste.trim()) return;
            onResult(paste.trim());
          }}
        >
          <label>
            Nội dung QR, liên kết mời hoặc mã OTP 6 số
            <input
              autoFocus
              placeholder="VD: 482 915 hoặc http://.../student/class?code=SE1845&otp=482915"
              value={paste}
              onChange={(e) => setPaste(e.target.value)}
            />
          </label>
          <div className="row justify-end">
            <button type="button" onClick={close}>
              Hủy
            </button>
            <button className="primary" disabled={!paste.trim()}>
              Tham gia lớp
            </button>
          </div>
        </form>
      )}
    </Modal>
  );
}
