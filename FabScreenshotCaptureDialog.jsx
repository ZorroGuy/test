import { useCallback, useEffect, useRef, useState } from "react";
import html2canvas from "html2canvas";
import { Controller, useForm } from "react-hook-form";
import {
  Alert,
  AlertTitle,
  Box,
  Button,
  CircularProgress,
  Collapse,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Fab,
  IconButton,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import BugReportIcon from "@mui/icons-material/BugReport";
import CloseIcon from "@mui/icons-material/Close";
import CloudUploadRoundedIcon from "@mui/icons-material/CloudUploadRounded";
import DeleteForeverIcon from "@mui/icons-material/DeleteForever";
import ImageOutlinedIcon from "@mui/icons-material/ImageOutlined";
import PhotoCameraIcon from "@mui/icons-material/PhotoCamera";
import PhotoLibraryIcon from "@mui/icons-material/PhotoLibrary";

// ---------- Constants ----------

const JIRA_BASE_URL =
  import.meta.env.VITE_APP_ENV === "prod"
    ? "https://lapig.chola.murugappa.com/cseljiraapi/1.0.0"
    : "/api5";

const DEFAULT_JIRA_TICKET_URL = `${JIRA_BASE_URL}/ticket/create-with-attachment`;

const DEFAULT_CC_RECIPIENTS = [
  "CSELLOS@chola.murugappa.com",
  "manikandansk@chola.murugappa.com",
  "manojkumarbs@chola.murugappa.com",
  "nakkeeranj@chola.murugappa.com",
  "ashwinrajr@chola.murugappa.com",
  "mdwasim@chola.murugappa.com",
  "santhoshkumarm@chola.murugappa.com",
];

const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5 MB

const EMAIL_REGEX = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/;

// First matching path wins. Anything else shows "NA".
const PAGE_LABELS = [
  ["/create-loan", "QDE"],
  ["/recent-loan-application", "Recent Loan Applications"],
  ["/dashboard-access", "Dashboard Access"],
  ["/user-profile", "Profile"],
  ["/loan-application", "DDE"],
  ["/eligibility", "DDE"],
  ["/banking", "DDE"],
  ["/employment", "DDE"],
  ["/kyc/external", "DDE"],
  ["/reference/add", "DDE"],
  ["/add-visitor", "DDE"],
  ["/add-visit", "DDE"],
  ["/document-submission", "DDE"],
  ["/other-documents/other", "DDE"],
  ["/credit-queue", "DDE"],
  ["/loan-summary", "DDE"],
  ["/cmr-report/cmr", "DDE"],
];

// ---------- Helpers ----------

const getEnvLabel = () =>
  import.meta.env.VITE_APP_ENV === "prod" ? "PROD" : "UAT";

const getPageLabel = (pathname = "") => {
  const path = pathname.toLowerCase();
  if (!path || path === "/") return "Dashboard";

  const match = PAGE_LABELS.find(([route]) => path.includes(route));
  return match ? match[1] : "NA";
};

// react-router keeps navigation state in history.state.usr
const getRouterState = () => window.history.state?.usr || {};

const buildIssueTitle = ({ pageLabel, loanType, leadNo }) =>
  [getEnvLabel(), pageLabel, loanType, leadNo].filter(Boolean).join(" | ");

const parseEmails = (text = "") =>
  text
    .split(",")
    .map((email) => email.trim())
    .filter(Boolean);

const findInvalidEmail = (emails) =>
  emails.find((email) => !EMAIL_REGEX.test(email));

const validateImage = (file) => {
  if (!file.type.startsWith("image/")) return "Only image files are allowed.";
  if (file.size > MAX_FILE_SIZE) return "File size should be less than 5 MB.";
  return "";
};

const captureScreenshot = async () => {
  const canvas = await html2canvas(document.body, {
    useCORS: true,
    backgroundColor: "white",
    logging: false,
    scale: 1,
    scrollX: 0,
    scrollY: 0,
    windowWidth: document.documentElement.scrollWidth,
    windowHeight: document.documentElement.scrollHeight,
  });

  const blob = await new Promise((resolve) =>
    canvas.toBlob(resolve, "image/png"),
  );
  if (!blob) throw new Error("Empty screenshot");

  return new File([blob], `screenshot_${Date.now()}.png`, {
    type: "image/png",
  });
};

const raiseJiraIssue = async ({ url, token, payload, file }) => {
  const formData = new FormData();
  formData.append("data", JSON.stringify(payload));
  formData.append("file", file);

  const response = await fetch(url, {
    method: "POST",
    body: formData,
    headers: { Authorization: `Bearer ${token}` },
  });

  const data = await response.json().catch(() => ({}));
  return { ok: response.status === 200, status: response.status, data };
};

// ---------- Styles ----------

const uploadBoxSx = (hasError) => ({
  border: hasError ? "1px dashed red" : "1.5px dashed #B0BEC5",
  borderRadius: 3,
  minHeight: 190,
  width: "100%",
  background: "linear-gradient(180deg, #f9fcff 0%, #eef5fc 100%)",
  display: "flex",
  justifyContent: "center",
  alignItems: "center",
  p: 2,
});

const panelSx = {
  display: "flex",
  flexDirection: "column",
  alignItems: "center",
  gap: 2,
  width: "100%",
  maxWidth: 420,
  p: { xs: 2, sm: 2.5 },
  borderRadius: 3,
  border: "1px solid rgba(135, 164, 194, 0.28)",
  background:
    "linear-gradient(180deg, rgba(255,255,255,0.98) 0%, rgba(242,247,252,0.98) 100%)",
  boxShadow: "0 14px 36px rgba(22, 69, 114, 0.10)",
};

const previewFrameSx = {
  position: "relative",
  width: "100%",
  maxWidth: 340,
  minHeight: 190,
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  overflow: "hidden",
  borderRadius: 3,
  border: "1px solid rgba(143, 170, 197, 0.35)",
  background:
    "linear-gradient(180deg, rgba(246,250,254,1) 0%, rgba(231,239,247,1) 100%)",
};

const deleteButtonSx = {
  position: "absolute",
  top: 12,
  right: 12,
  width: 34,
  height: 34,
  background: "rgba(255,255,255,0.96)",
  boxShadow: "0 8px 18px rgba(12, 32, 52, 0.18)",
  "&:hover": { background: "#fff" },
};

const actionButtonSx = {
  flex: 1,
  minHeight: 48,
  borderRadius: 3,
  fontWeight: 700,
  textTransform: "none",
  boxShadow: "none",
};

const galleryButtonSx = {
  ...actionButtonSx,
  color: "#24507b",
  borderColor: "rgba(60, 99, 135, 0.26)",
  backgroundColor: "rgba(255,255,255,0.88)",
};

const cameraButtonSx = {
  ...actionButtonSx,
  color: "#fff",
  background: "linear-gradient(135deg, #1f6fb2 0%, #174f8a 100%)",
};

const labelSx = {
  color: "#244361",
  fontSize: "0.95rem",
  fontWeight: 800,
  textAlign: "center",
};

const hintSx = {
  color: "#5B6B82",
  fontWeight: 600,
  textAlign: "center",
};

const ALERT_BORDER_COLORS = {
  success: "#2E7D32",
  error: "#D32F2F",
  warning: "#ED6C02",
  info: "#0288D1",
};

// ---------- Small components ----------

function AlertMessage({ alert, onClose }) {
  useEffect(() => {
    if (!alert) return undefined;
    const timer = setTimeout(onClose, 5000);
    return () => clearTimeout(timer);
  }, [alert, onClose]);

  return (
    <Box
      sx={{ position: "fixed", bottom: "2.5%", left: 10, right: 10, zIndex: 9000 }}
    >
      <Collapse in={Boolean(alert)}>
        {alert && (
          <Alert
            severity={alert.severity}
            action={
              <IconButton size="small" color="inherit" onClick={onClose}>
                <CloseIcon fontSize="inherit" />
              </IconButton>
            }
            sx={{
              mt: 2,
              borderRadius: 2,
              alignItems: "center",
              border: `1px solid ${ALERT_BORDER_COLORS[alert.severity]}`,
            }}
          >
            {alert.title && <AlertTitle>{alert.title}</AlertTitle>}
            {alert.message}
          </Alert>
        )}
      </Collapse>
    </Box>
  );
}

function ScreenshotUpload({ value, onChange, hasError, onInvalidFile }) {
  const galleryInputRef = useRef(null);
  const cameraInputRef = useRef(null);
  const [previewUrl, setPreviewUrl] = useState("");

  useEffect(() => {
    if (!value) {
      setPreviewUrl("");
      return undefined;
    }
    const url = URL.createObjectURL(value);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [value]);

  const handleFileChange = (event) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    const errorMessage = validateImage(file);
    if (errorMessage) {
      onInvalidFile(errorMessage);
      return;
    }
    onChange(file);
  };

  return (
    <Box sx={uploadBoxSx(hasError)}>
      <input
        ref={galleryInputRef}
        type="file"
        accept="image/*"
        hidden
        onChange={handleFileChange}
      />
      <input
        ref={cameraInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        hidden
        onChange={handleFileChange}
      />

      <Box sx={panelSx}>
        {previewUrl ? (
          <>
            <Box>
              <Typography sx={labelSx}>Screenshot</Typography>
              <Typography variant="body2" sx={hintSx}>
                Image selected. You can replace it using Gallery or Camera.
              </Typography>
            </Box>
            <Box sx={previewFrameSx}>
              <img
                src={previewUrl}
                alt="Screenshot preview"
                style={{
                  display: "block",
                  width: "100%",
                  maxHeight: 240,
                  objectFit: "contain",
                }}
              />
              <IconButton
                aria-label="Remove screenshot"
                onClick={() => onChange(null)}
                sx={deleteButtonSx}
              >
                <DeleteForeverIcon fontSize="small" color="error" />
              </IconButton>
            </Box>
          </>
        ) : (
          <>
            <EmptyUploadIcon />
            <Box>
              <Typography sx={labelSx}>Screenshot</Typography>
              <Typography variant="body2" sx={{ ...hintSx, maxWidth: 320 }}>
                Choose an image from your gallery or capture a fresh photo.
              </Typography>
            </Box>
          </>
        )}

        <Box
          sx={{
            display: "grid",
            gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr" },
            gap: 1.25,
            width: "100%",
            maxWidth: 360,
          }}
        >
          <Button
            variant="outlined"
            startIcon={<PhotoLibraryIcon />}
            onClick={() => galleryInputRef.current?.click()}
            sx={galleryButtonSx}
          >
            Gallery
          </Button>
          <Button
            variant="contained"
            startIcon={<PhotoCameraIcon />}
            onClick={() => cameraInputRef.current?.click()}
            sx={cameraButtonSx}
          >
            Camera
          </Button>
        </Box>
      </Box>
    </Box>
  );
}

function EmptyUploadIcon() {
  return (
    <Box
      sx={{
        position: "relative",
        width: 96,
        height: 96,
        borderRadius: "30px",
        display: "grid",
        placeItems: "center",
        background:
          "radial-gradient(circle at top, #ffffff 0%, #eef5ff 52%, #d7e7fb 100%)",
        border: "1px solid #bfd5ee",
        boxShadow: "0 16px 34px rgba(15, 76, 129, 0.16)",
      }}
    >
      <Box
        sx={{
          width: 58,
          height: 58,
          borderRadius: "20px",
          display: "grid",
          placeItems: "center",
          background: "linear-gradient(135deg, #ffffff 0%, #f4f9ff 100%)",
          border: "1px solid rgba(66, 105, 142, 0.14)",
        }}
      >
        <ImageOutlinedIcon sx={{ fontSize: 30, color: "#2d5f91" }} />
      </Box>
      <Box
        sx={{
          position: "absolute",
          left: 8,
          bottom: 8,
          width: 28,
          height: 28,
          borderRadius: "50%",
          display: "grid",
          placeItems: "center",
          color: "#fff",
          background: "linear-gradient(135deg, #1f6fb2 0%, #174f8a 100%)",
        }}
      >
        <CloudUploadRoundedIcon sx={{ fontSize: 16 }} />
      </Box>
      <Box
        sx={{
          position: "absolute",
          right: 8,
          bottom: 8,
          px: 0.75,
          py: 0.35,
          borderRadius: 999,
          fontSize: "0.66rem",
          fontWeight: 800,
          color: "#24507b",
          backgroundColor: "rgba(255,255,255,0.92)",
          border: "1px solid rgba(66, 105, 142, 0.16)",
        }}
      >
        IMG
      </Box>
    </Box>
  );
}

// ---------- Main component ----------

const EMPTY_FORM = { screenshot: null, ccEmails: "", description: "" };

export default function FabScreenshotCaptureDialog({
  reportIssueOpen = false,
  setReportIssueOpen = () => {},
  showFab = false,
  dialogTitle = "Raise a bug/issue",
  userData = {}, // { emailID, mobileNo }
  leadId = "",
  loanType = "",
  jiraTicketUrl = DEFAULT_JIRA_TICKET_URL,
  jiraToken = import.meta.env.VITE_JIRA_TICKET_TOKEN,
  defaultCcRecipients = DEFAULT_CC_RECIPIENTS,
  onSubmit,
}) {
  const [open, setOpen] = useState(false);
  const [capturing, setCapturing] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorText, setErrorText] = useState("");
  const [alert, setAlert] = useState(null);

  const { control, handleSubmit, reset, setValue } = useForm({
    defaultValues: EMPTY_FORM,
  });

  const routerState = getRouterState();
  const leadDetail = routerState.leadDetail || {};
  const pageLabel = getPageLabel(window.location.pathname);
  const leadNo = leadId ? String(leadId) : leadDetail.application_no;
  const title = buildIssueTitle({
    pageLabel,
    loanType: loanType || leadDetail.loan_type,
    leadNo,
  });

  const showAlert = (severity, message, alertTitle = "") =>
    setAlert({ severity, message, title: alertTitle });

  const closeAlert = useCallback(() => setAlert(null), []);

  const startReport = async () => {
    setErrorText("");
    setCapturing(true);
    try {
      const file = await captureScreenshot();
      setValue("screenshot", file);
    } catch (error) {
      console.error(error);
      setErrorText("Screenshot capture failed. Please upload an image.");
    } finally {
      setCapturing(false);
      setOpen(true);
    }
  };

  // Open when the parent sets reportIssueOpen (e.g. from a header menu)
  useEffect(() => {
    if (reportIssueOpen) startReport();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reportIssueOpen]);

  const resetAndClose = () => {
    setOpen(false);
    setErrorText("");
    reset(EMPTY_FORM);
    setReportIssueOpen(false);
  };

  const closeDialog = () => {
    if (!submitting) resetAndClose();
  };

  const submitIssue = async ({ screenshot, ccEmails, description }) => {
    setErrorText("");

    if (!screenshot) {
      setErrorText("Please attach a screenshot/image before submitting.");
      return;
    }

    const ccList = parseEmails(ccEmails);
    const invalidEmail = findInvalidEmail(ccList);
    if (invalidEmail) {
      showAlert("error", `Invalid CC email: ${invalidEmail}`, "Error Message");
      return;
    }

    const payload = {
      email: userData?.emailID ?? "",
      summary: title,
      description: description.trim(),
      lead_application_no: leadId ? String(leadId) : "",
      app_stage_parent: pageLabel,
      zone: leadDetail.zone || "",
      source_branch: leadDetail.branch || "",
      contact_no: userData?.mobileNo,
      priority: "High",
      recipients: [...defaultCcRecipients, ...ccList],
      attachment: screenshot.name,
    };

    setSubmitting(true);
    try {
      const { ok, status, data } = await raiseJiraIssue({
        url: jiraTicketUrl,
        token: jiraToken,
        payload,
        file: screenshot,
      });

      if (!ok) {
        const message =
          status === 400 && data?.detail?.message
            ? data.detail.message
            : "Failed to raise issue. Please try again.";
        showAlert("error", message, "Error Message");
        return;
      }

      const ticket =
        data?.ticket_key || data?.detail?.existing_tickets?.join(", ");
      showAlert(
        "success",
        `${ticket}: Jira issue raised successfully. Please check your email for updates.`,
        "Success Message",
      );
      onSubmit?.(screenshot);
      resetAndClose();
    } catch (error) {
      console.error(error);
      setErrorText("Failed to raise issue. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      {showFab && (
        <Fab
          color="primary"
          aria-label="Report issue"
          onClick={startReport}
          disabled={capturing || open}
          sx={{ position: "fixed", right: 24, bottom: 24, zIndex: 1500 }}
          data-html2canvas-ignore="true"
        >
          {capturing ? <CircularProgress size={22} color="inherit" /> : <BugReportIcon />}
        </Fab>
      )}

      <Dialog open={open} onClose={closeDialog} fullWidth maxWidth="sm">
        <DialogTitle>{dialogTitle}</DialogTitle>

        <DialogContent>
          <Stack spacing={2} sx={{ pt: 1 }}>
            <TextField fullWidth label="Title" value={title} disabled required />

            <Controller
              name="ccEmails"
              control={control}
              render={({ field }) => (
                <TextField
                  {...field}
                  fullWidth
                  label="CC Email"
                  placeholder="Enter email addresses to CC (comma-separated)"
                />
              )}
            />

            <Controller
              name="description"
              control={control}
              rules={{ validate: (text) => Boolean(text.trim()) }}
              render={({ field, fieldState }) => (
                <TextField
                  {...field}
                  fullWidth
                  required
                  multiline
                  minRows={3}
                  label="Issue Description"
                  placeholder="Enter any additional Issue Description..."
                  error={Boolean(fieldState.error)}
                  helperText={
                    fieldState.error ? "Issue Description is required" : ""
                  }
                />
              )}
            />

            <Controller
              name="screenshot"
              control={control}
              render={({ field }) => (
                <ScreenshotUpload
                  value={field.value}
                  onChange={field.onChange}
                  hasError={Boolean(errorText) && !field.value}
                  onInvalidFile={(message) =>
                    showAlert("error", message, "Error Message")
                  }
                />
              )}
            />

            {errorText && (
              <Typography color="error" variant="body2">
                {errorText}
              </Typography>
            )}
          </Stack>
        </DialogContent>

        <DialogActions sx={{ px: 2.5, pb: 2.5 }}>
          <Button variant="outlined" onClick={closeDialog} disabled={submitting}>
            Cancel
          </Button>
          <Button
            variant="contained"
            onClick={handleSubmit(submitIssue)}
            disabled={submitting}
            startIcon={
              submitting ? <CircularProgress size={16} color="inherit" /> : null
            }
          >
            Submit
          </Button>
        </DialogActions>
      </Dialog>

      <AlertMessage alert={alert} onClose={closeAlert} />
    </>
  );
}
