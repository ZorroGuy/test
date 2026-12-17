/* eslint-disable react/prop-types */
/**
 * FabScreenshotCaptureDialog (self-contained)
 *
 * Everything this dialog needs is inside this one file: the file upload card
 * (gallery / camera / Flutter picker, preview, delete), the error boundary,
 * the alert and the small file helpers. No Redux, no RTK Query, no app config.
 *
 * Needs: react, @mui/material, @mui/icons-material, react-hook-form, html2canvas
 */
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import html2canvas from "html2canvas";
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
  Divider,
  Drawer,
  Fab,
  IconButton,
  List,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  Stack,
  Typography,
  TextField,
} from "@mui/material";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import ErrorIcon from "@mui/icons-material/Error";
import WarningIcon from "@mui/icons-material/Warning";
import InfoIcon from "@mui/icons-material/Info";
import CloseIcon from "@mui/icons-material/Close";
import DeleteForeverIcon from "@mui/icons-material/DeleteForever";
import PictureAsPdfIcon from "@mui/icons-material/PictureAsPdf";
import ImageOutlinedIcon from "@mui/icons-material/ImageOutlined";
import DescriptionIcon from "@mui/icons-material/Description";
import CloudUploadRoundedIcon from "@mui/icons-material/CloudUploadRounded";
import PhotoLibraryIcon from "@mui/icons-material/PhotoLibrary";
import PhotoCameraIcon from "@mui/icons-material/PhotoCamera";
import { Controller, useForm } from "react-hook-form";

/* ------------------------------------------------------------------ */
/* Defaults (were in config/config.*.js and constants/appConstants.js) */
/* ------------------------------------------------------------------ */

const DEFAULT_JIRA_TICKET_URL =
  (import.meta.env.VITE_APP_ENV === "prod"
    ? "https://lapig.chola.murugappa.com/cseljiraapi/1.0.0"
    : "/api5") + "/ticket/create-with-attachment";

const DEFAULT_CC_RECIPIENTS = [
  "CSELLOS@chola.murugappa.com",
  "manikandansk@chola.murugappa.com",
  "manojkumarbs@chola.murugappa.com",
  "nakkeeranj@chola.murugappa.com",
  "ashwinrajr@chola.murugappa.com",
  "mdwasim@chola.murugappa.com",
  "santhoshkumarm@chola.murugappa.com",
];

const WEBVIEW_REDIRECTION_URL = `${window.location.origin}/redirect`;

/* ------------------------------------------------------------------ */
/* Flutter bridge (was utils/Bridge.js)                                */
/* ------------------------------------------------------------------ */

const isFlutter = () => !!window.flutter_inappwebview;

const sendToFlutter = async (method, ...args) => {
  if (!isFlutter()) return null;
  return window.flutter_inappwebview.callHandler(method, ...args);
};

/* ------------------------------------------------------------------ */
/* File helpers (were in utils/Helper.js)                              */
/* ------------------------------------------------------------------ */

const detectMimeTypeFromBase64 = (base64) => {
  const rawBase64 = base64.split(",")[1];
  if (rawBase64.startsWith("/9j/")) return "image/jpeg";
  if (rawBase64.startsWith("iVBORw0KGgo")) return "image/png";
  if (rawBase64.startsWith("JVBER")) return "application/pdf";
  if (rawBase64.startsWith("UEsDB"))
    return "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
  if (rawBase64.startsWith("0M8R4KGx")) return "application/msword";
  return "application/octet-stream";
};

const base64ToBlob = (base64, mimeType) => {
  const cleanBase64 = base64.includes(",") ? base64.split(",")[1] : base64;
  const byteChars = atob(cleanBase64);
  const byteArrays = [];

  for (let i = 0; i < byteChars.length; i += 512) {
    const slice = byteChars.slice(i, i + 512);
    const byteNumbers = new Array(slice.length);
    for (let j = 0; j < slice.length; j++) {
      byteNumbers[j] = slice.charCodeAt(j);
    }
    byteArrays.push(new Uint8Array(byteNumbers));
  }

  return new Blob(byteArrays, { type: mimeType });
};

const getFileMetaFromBlob = (blob) => {
  const type = blob.type;
  if (type.startsWith("image/")) return { type: "image", mime: type };
  if (type === "application/pdf") return { type: "pdf", mime: type };
  return { type: "file", mime: type };
};

const getFileMetaFromSignature = async (blob) => {
  const bytes = new Uint8Array(await blob.slice(0, 16).arrayBuffer());
  const hasPrefix = (...prefix) =>
    prefix.every((value, index) => bytes[index] === value);
  const hasAsciiAt = (offset, text) =>
    text
      .split("")
      .every(
        (character, index) => bytes[offset + index] === character.charCodeAt(0),
      );

  if (hasPrefix(0xff, 0xd8, 0xff)) return { type: "image", mime: "image/jpeg" };
  if (hasPrefix(0x89, 0x50, 0x4e, 0x47))
    return { type: "image", mime: "image/png" };
  if (hasPrefix(0x47, 0x49, 0x46, 0x38))
    return { type: "image", mime: "image/gif" };
  if (hasPrefix(0x42, 0x4d)) return { type: "image", mime: "image/bmp" };
  if (hasAsciiAt(0, "RIFF") && hasAsciiAt(8, "WEBP"))
    return { type: "image", mime: "image/webp" };
  if (hasPrefix(0x25, 0x50, 0x44, 0x46))
    return { type: "pdf", mime: "application/pdf" };
  return { type: "file", mime: blob.type || "application/octet-stream" };
};

const getResolvedFileMetaFromBlob = async (blob) => {
  const directMeta = getFileMetaFromBlob(blob);
  if (
    directMeta.type !== "file" ||
    (blob.type && blob.type !== "application/octet-stream")
  ) {
    return directMeta;
  }
  try {
    return await getFileMetaFromSignature(blob);
  } catch {
    return directMeta;
  }
};

/* ------------------------------------------------------------------ */
/* ErrorBoundary (was components/common/ErrorBoundary.jsx)             */
/* ------------------------------------------------------------------ */

class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error, info) {
    console.error("Uncaught error:", error);
    console.error("Component stack:", info.componentStack);
  }

  render() {
    if (this.state.hasError) return null;
    return this.props.children;
  }
}

/* ------------------------------------------------------------------ */
/* Alert (was CommonAlert.jsx + AlertContext.jsx)                      */
/* ------------------------------------------------------------------ */

const CommonAlert = ({
  severity = "info",
  title,
  message,
  open = true,
  autoClose = false,
  duration = 5000,
  onClose,
}) => {
  const [visible, setVisible] = useState(open);

  useEffect(() => {
    setVisible(open);
  }, [open]);

  useEffect(() => {
    if (autoClose && visible) {
      const timer = setTimeout(() => {
        setVisible(false);
        if (onClose) onClose();
      }, duration);
      return () => clearTimeout(timer);
    }
    return undefined;
  }, [autoClose, visible, duration, onClose]);

  const handleClose = () => {
    setVisible(false);
    if (onClose) onClose();
  };

  const icons = {
    success: <CheckCircleIcon fontSize="inherit" />,
    error: <ErrorIcon fontSize="inherit" />,
    warning: <WarningIcon fontSize="inherit" />,
    info: <InfoIcon fontSize="inherit" />,
  };

  const borderColors = {
    success: "#2E7D32",
    error: "#D32F2F",
    warning: "#ED6C02",
    info: "#0288D1",
  };

  return (
    <ErrorBoundary>
      <div style={{ marginTop: 16 }}>
        <Collapse in={visible}>
          <Alert
            severity={severity}
            icon={icons[severity]}
            action={
              <IconButton
                aria-label="close"
                color="inherit"
                size="small"
                onClick={handleClose}
              >
                <CloseIcon fontSize="inherit" />
              </IconButton>
            }
            sx={{
              borderRadius: 2,
              mb: 1,
              boxShadow: 0,
              alignItems: "center",
              border: `1px solid ${borderColors[severity]}`,
            }}
          >
            {title && <AlertTitle>{title}</AlertTitle>}
            {message}
          </Alert>
        </Collapse>
      </div>
    </ErrorBoundary>
  );
};

// Same API as the old useAlert(): showAlert(severity, message, title)
const useLocalAlert = () => {
  const [alert, setAlert] = useState({
    open: false,
    severity: "info",
    title: "",
    message: "",
  });

  const showAlert = useCallback((severity, message, title = "") => {
    setAlert({ open: true, severity, title, message });
  }, []);

  const closeAlert = useCallback(() => {
    setAlert((prev) => ({ ...prev, open: false }));
  }, []);

  const alertNode = (
    <ErrorBoundary>
      <div
        style={{
          position: "fixed",
          bottom: "2.5%",
          left: 10,
          right: 10,
          zIndex: 9000,
        }}
      >
        {alert.open && (
          <CommonAlert
            open={alert.open}
            severity={alert.severity}
            title={alert.title}
            message={alert.message}
            autoClose
            onClose={closeAlert}
          />
        )}
      </div>
    </ErrorBoundary>
  );

  return { showAlert, alertNode };
};

/* ------------------------------------------------------------------ */
/* FileUploadCard (was components/elements/FileUploadCard/*)           */
/* ------------------------------------------------------------------ */

const MAX_UPLOAD_FILE_SIZE_BYTES = 5 * 1024 * 1024;

const imageActionContainerSx = {
  display: "grid",
  gridTemplateColumns: { xs: "1fr", sm: "repeat(2, minmax(0, 1fr))" },
  gap: 1.25,
  width: "100%",
  maxWidth: 360,
};

const imagePanelSx = {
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
  boxShadow: "inset 0 1px 0 rgba(255,255,255,0.9)",
};

const imageActionButtonSx = {
  flex: 1,
  minWidth: 0,
  minHeight: 48,
  borderRadius: 3,
  fontWeight: 700,
  textTransform: "none",
  boxShadow: "none",
  borderWidth: "1px",
  "&:hover": {
    borderWidth: "1px",
    boxShadow: "0 10px 22px rgba(22, 69, 114, 0.12)",
  },
};

const outlinedActionSx = {
  color: "#24507b",
  borderColor: "rgba(60, 99, 135, 0.26)",
  backgroundColor: "rgba(255,255,255,0.88)",
  "&:hover": {
    backgroundColor: "#ffffff",
    borderColor: "rgba(36, 80, 123, 0.40)",
  },
};

const containedActionSx = {
  color: "#fff",
  background: "linear-gradient(135deg, #1f6fb2 0%, #174f8a 100%)",
  "&:hover": {
    background: "linear-gradient(135deg, #1a629d 0%, #123f6d 100%)",
  },
};

// Popup window for PDF preview on web (was components/common/GlobalSdk.jsx)
const openPreviewWindow = (url, width = 400, height = 650) => {
  const left = window.screenX + (window.outerWidth - width) / 2;
  const top = window.screenY + (window.outerHeight - height) / 2;
  const popup = window.open(
    url,
    "SDKWindow",
    `width=${width},height=${height},left=${left},top=${top},resizable=yes,scrollbars=yes`,
  );
  if (!popup) alert("Popup blocked! Please allow popups for this site.");
};

function useFileUploadCard({
  value,
  onChange,
  uploadApi,
  finalUploadApi,
  category,
  subCategory,
  referenceId,
  uploadType,
  choosedDoc,
  partyName,
  partyId,
  canUpload,
  uploadOnSelect,
  acceptsPdf,
  acceptedFileTypesLabel,
  showAlert,
}) {
  const [preview, setPreview] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [openPicker, setOpenPicker] = useState(false);
  const galleryInputRef = useRef(null);
  const cameraInputRef = useRef(null);

  const validateFileSize = (file) => {
    if (!file || file.size <= MAX_UPLOAD_FILE_SIZE_BYTES) return true;
    showAlert("error", "File size should be less than 5 MB.", "Error Message");
    return false;
  };

  const validateFileType = async (file) => {
    if (!file) return null;
    const resolvedMeta = await getResolvedFileMetaFromBlob(file);
    const mimeType = resolvedMeta?.mime || file.type || "";
    const isAllowedType =
      mimeType.startsWith("image/") ||
      (acceptsPdf && mimeType === "application/pdf");

    if (!isAllowedType) {
      showAlert(
        "error",
        `Only ${acceptedFileTypesLabel} are allowed.`,
        "Error Message",
      );
      return null;
    }

    return {
      mimeType,
      fileType: mimeType === "application/pdf" ? "pdf" : "image",
    };
  };

  const handleDeleteLocalFile = () => {
    if (preview?.previewUrl) URL.revokeObjectURL(preview.previewUrl);
    setPreview(null);
    onChange(null);
  };

  useEffect(() => {
    let isActive = true;
    let nextObjectUrl = null;

    const syncPreviewFromValue = async () => {
      if (!value) {
        setPreview((previousPreview) => {
          if (previousPreview?.isObjectUrl && previousPreview.previewUrl) {
            URL.revokeObjectURL(previousPreview.previewUrl);
          }
          return null;
        });
        return;
      }

      if (value?.fromDms && value.previewUrl) {
        setPreview((previousPreview) => {
          if (
            previousPreview?.isObjectUrl &&
            previousPreview.previewUrl &&
            previousPreview.previewUrl !== value.previewUrl
          ) {
            URL.revokeObjectURL(previousPreview.previewUrl);
          }
          return {
            previewUrl: value.previewUrl,
            fileType: value.fileType || "image",
            mimeType: value.mimeType || "",
            isObjectUrl: String(value.previewUrl).startsWith("blob:"),
          };
        });
        return;
      }

      if (
        typeof globalThis.File !== "undefined" &&
        value instanceof globalThis.File
      ) {
        const resolvedMeta = await getResolvedFileMetaFromBlob(value);
        if (!isActive) return;

        nextObjectUrl = URL.createObjectURL(value);
        setPreview((previousPreview) => {
          if (
            previousPreview?.isObjectUrl &&
            previousPreview.previewUrl &&
            previousPreview.previewUrl !== nextObjectUrl
          ) {
            URL.revokeObjectURL(previousPreview.previewUrl);
          }
          return {
            previewUrl: nextObjectUrl,
            fileType:
              resolvedMeta?.type === "pdf"
                ? "pdf"
                : resolvedMeta?.type === "image"
                  ? "image"
                  : value.type === "application/pdf"
                    ? "pdf"
                    : "image",
            mimeType: resolvedMeta?.mime || value.type || "",
            isObjectUrl: true,
          };
        });
      }
    };

    void syncPreviewFromValue();

    return () => {
      isActive = false;
      if (nextObjectUrl) URL.revokeObjectURL(nextObjectUrl);
    };
  }, [value]);

  // uploadApi / finalUploadApi are optional async functions. When
  // uploadOnSelect is false (as in the report dialog) the File is just
  // stored in the form.
  const uploadFile = async (file) => {
    if (!canUpload) return;
    if (!uploadOnSelect || !uploadApi) {
      onChange(file);
      return;
    }

    const unwrap = (res) =>
      typeof res?.unwrap === "function" ? res.unwrap() : res;

    try {
      setUploading(true);
      const basePayload = {
        category,
        subCategory,
        referenceId,
        documentType:
          uploadType === "salary"
            ? "salary_slip"
            : uploadType === "pan"
              ? "pan"
              : choosedDoc,
        partyName,
        partyId,
      };

      if (uploadType === "pan" && uploadApi && finalUploadApi) {
        const ocrRes = await unwrap(uploadApi({ image: file }));
        if (!ocrRes?.status) {
          showAlert("error", ocrRes?.message, "Error Message");
          setPreview(null);
          return;
        }
        const res = await unwrap(finalUploadApi({ ...basePayload, file }));
        if (res?.status) {
          showAlert("success", "File Upload Successfully", "Success Message");
          onChange(res.result.dms_id);
        } else {
          showAlert("error", "File upload failed. Please try again.");
        }
      } else {
        const res = await unwrap(uploadApi({ ...basePayload, file }));
        if (res?.status) {
          if (uploadType !== "pan") {
            showAlert("success", "File Upload Successfully", "Success Message");
          }
          onChange(res.result.dms_id);
        } else {
          showAlert("error", "File upload failed. Please try again.");
        }
      }
    } catch {
      showAlert("error", "File upload failed. Please try again.");
      setPreview(null);
    } finally {
      setUploading(false);
    }
  };

  const handleWebSelect = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!validateFileSize(file)) {
      e.target.value = "";
      return;
    }
    const fileMeta = await validateFileType(file);
    if (!fileMeta) {
      e.target.value = "";
      return;
    }

    setPreview({
      previewUrl: URL.createObjectURL(file),
      fileType: fileMeta.fileType,
      mimeType: fileMeta.mimeType,
      isObjectUrl: true,
    });

    uploadFile(file);
    e.target.value = "";
  };

  const handleFlutterPicker = async (source) => {
    try {
      setOpenPicker(false);
      const fileData = await sendToFlutter(
        "CapturefileanddocumentBaseUrl",
        source,
      );
      if (!fileData?.path) return;

      const base64 = `data:image/jpg;base64,${fileData.path}`;
      const mimeType = detectMimeTypeFromBase64(base64);
      const blob = base64ToBlob(base64, mimeType);
      const file = new File([blob], `upload.${mimeType.split("/")[1]}`, {
        type: mimeType,
      });
      if (!validateFileSize(file)) return;
      const fileMeta = await validateFileType(file);
      if (!fileMeta) return;

      setPreview({
        previewUrl: URL.createObjectURL(file),
        fileType: fileMeta.fileType,
        mimeType: fileMeta.mimeType,
        isObjectUrl: true,
      });

      uploadFile(file);
    } catch {
      showAlert("error", "File selection failed.");
    }
  };

  const openWebPicker = (source) => {
    if (uploading || !canUpload) return;
    if (source === "camera") {
      cameraInputRef.current?.click();
      return;
    }
    galleryInputRef.current?.click();
  };

  return {
    preview,
    uploading,
    openPicker,
    setOpenPicker,
    galleryInputRef,
    cameraInputRef,
    handleDeleteLocalFile,
    handleWebSelect,
    handleFlutterPicker,
    openWebPicker,
  };
}

function FileUploadActions({
  acceptsPdf,
  isLocked,
  canUpload,
  handleFlutterPicker,
  openWebPicker,
}) {
  return (
    <Box sx={imageActionContainerSx}>
      <Button
        variant="outlined"
        size="medium"
        sx={{ ...imageActionButtonSx, ...outlinedActionSx }}
        startIcon={<PhotoLibraryIcon />}
        disabled={isLocked || !canUpload}
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          if (isFlutter()) {
            void handleFlutterPicker("Gallery");
            return;
          }
          openWebPicker("gallery");
        }}
      >
        Gallery
      </Button>
      {acceptsPdf && isFlutter() && (
        <Button
          variant="outlined"
          size="medium"
          sx={{ ...imageActionButtonSx, ...outlinedActionSx }}
          startIcon={<DescriptionIcon />}
          disabled={isLocked || !canUpload}
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            void handleFlutterPicker("File");
          }}
        >
          Document
        </Button>
      )}
      <Button
        variant="contained"
        size="medium"
        sx={{ ...imageActionButtonSx, ...containedActionSx }}
        startIcon={<PhotoCameraIcon />}
        disabled={isLocked || !canUpload}
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          if (isFlutter()) {
            void handleFlutterPicker("Camera");
            return;
          }
          openWebPicker("camera");
        }}
      >
        Camera
      </Button>
    </Box>
  );
}

function FileUploadEmpty({ label, isImageUpload, acceptsPdf, actionsNode }) {
  return (
    <Box sx={imagePanelSx}>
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
          boxShadow:
            "inset 0 1px 0 rgba(255,255,255,0.95), 0 16px 34px rgba(15, 76, 129, 0.16)",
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
            boxShadow: "0 8px 20px rgba(36, 80, 123, 0.10)",
          }}
        >
          {isImageUpload ? (
            <ImageOutlinedIcon sx={{ fontSize: 30, color: "#2d5f91", zIndex: 1 }} />
          ) : (
            <DescriptionIcon sx={{ fontSize: 30, color: "#2d5f91", zIndex: 1 }} />
          )}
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
            boxShadow: "0 8px 16px rgba(23, 79, 138, 0.28)",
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
            letterSpacing: "0.06em",
            color: "#24507b",
            backgroundColor: "rgba(255,255,255,0.92)",
            border: "1px solid rgba(66, 105, 142, 0.16)",
          }}
        >
          {isImageUpload ? "IMG" : "IMG / PDF"}
        </Box>
      </Box>
      <Box sx={{ display: "flex", flexDirection: "column", gap: 0.75 }}>
        {label ? (
          <Typography
            sx={{
              color: "#244361",
              fontSize: "0.95rem",
              fontWeight: 800,
              textAlign: "center",
            }}
          >
            {label}
          </Typography>
        ) : null}
        <Typography
          variant="body2"
          sx={{
            color: "#5B6B82",
            fontWeight: 600,
            textAlign: "center",
            maxWidth: 320,
            mx: "auto",
          }}
        >
          {isImageUpload
            ? "Choose an image from your gallery or capture a fresh photo."
            : acceptsPdf
              ? "Upload an image or PDF document."
              : "Upload an image document."}
        </Typography>
      </Box>
      {actionsNode}
    </Box>
  );
}

function DeleteBadge({ onDelete, sx, fontSize = "small" }) {
  return (
    <Box
      onClick={(e) => {
        e.stopPropagation();
        onDelete();
      }}
      sx={{ position: "absolute", cursor: "pointer", ...sx }}
    >
      <DeleteForeverIcon fontSize={fontSize} color="error" />
    </Box>
  );
}

function FileUploadPreview({
  preview,
  showDelete,
  hasInlinePickerActions,
  handleDeleteLocalFile,
  acceptsPdf,
  label,
  onPdfClick,
  actionsNode,
}) {
  if (!hasInlinePickerActions) {
    return (
      <Box position="relative">
        {preview.fileType === "image" ? (
          <img
            src={preview.previewUrl}
            alt="preview"
            style={{ maxHeight: 150, maxWidth: "100%", borderRadius: 8 }}
          />
        ) : (
          <PictureAsPdfIcon
            sx={{ fontSize: 48, color: "red" }}
            onClick={onPdfClick}
          />
        )}
        {showDelete && (
          <DeleteBadge
            onDelete={handleDeleteLocalFile}
            fontSize="medium"
            sx={{
              top: -10,
              right: -8,
              background: "#fff",
              borderRadius: "10%",
              boxShadow: 2,
            }}
          />
        )}
      </Box>
    );
  }

  return (
    <Box sx={imagePanelSx}>
      <Box sx={{ display: "flex", flexDirection: "column", gap: 0.75 }}>
        {label ? (
          <Typography
            sx={{
              color: "#244361",
              fontSize: "0.95rem",
              fontWeight: 800,
              textAlign: "center",
            }}
          >
            {label}
          </Typography>
        ) : null}
        <Typography
          variant="body2"
          sx={{ color: "#5B6B82", fontWeight: 600, textAlign: "center" }}
        >
          {acceptsPdf
            ? "File selected. You can replace it using Gallery or Camera."
            : "Image selected. You can replace it using Gallery or Camera."}
        </Typography>
      </Box>
      <Box sx={previewFrameSx}>
        {preview.fileType === "pdf" ? (
          <object
            data={preview.previewUrl}
            type={preview.mimeType || "application/pdf"}
            aria-label="PDF preview"
            style={{
              display: "block",
              width: "100%",
              height: 240,
              border: "none",
              borderRadius: 12,
              background: "#fff",
            }}
          >
            <Box
              sx={{
                width: "100%",
                height: 240,
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                justifyContent: "center",
                gap: 1,
                color: "#8b1e3f",
                background:
                  "linear-gradient(180deg, rgba(255,255,255,1) 0%, rgba(252,242,245,1) 100%)",
              }}
            >
              <PictureAsPdfIcon sx={{ fontSize: 56, color: "#d32f2f" }} />
              <Typography variant="body2" fontWeight={700}>
                Preview unavailable in-browser
              </Typography>
            </Box>
          </object>
        ) : (
          <img
            src={preview.previewUrl}
            alt="preview"
            style={{
              display: "block",
              width: "100%",
              maxHeight: 240,
              objectFit: "contain",
            }}
          />
        )}

        {showDelete && (
          <DeleteBadge
            onDelete={handleDeleteLocalFile}
            sx={{
              top: 12,
              right: 12,
              background: "rgba(255,255,255,0.96)",
              borderRadius: "50%",
              boxShadow: "0 8px 18px rgba(12, 32, 52, 0.18)",
              width: 34,
              height: 34,
              display: "grid",
              placeItems: "center",
            }}
          />
        )}
      </Box>
      {actionsNode}
    </Box>
  );
}

function FileUploadPicker({ open, onClose, acceptsPdf, handleFlutterPicker }) {
  return (
    <ErrorBoundary>
      <Drawer
        anchor="bottom"
        open={open}
        onClose={onClose}
        PaperProps={{
          sx: { borderTopLeftRadius: 16, borderTopRightRadius: 16, pb: 1 },
        }}
      >
        <Box px={2} py={1}>
          <Typography fontWeight={600} align="center" mb={1}>
            Choose file source
          </Typography>
          <Divider />
          <List>
            <ListItemButton onClick={() => handleFlutterPicker("Gallery")}>
              <ListItemIcon>
                <PhotoLibraryIcon color="primary" />
              </ListItemIcon>
              <ListItemText primary="Gallery" />
            </ListItemButton>
            {acceptsPdf && (
              <ListItemButton onClick={() => handleFlutterPicker("File")}>
                <ListItemIcon>
                  <DescriptionIcon color="primary" />
                </ListItemIcon>
                <ListItemText primary="Document" />
              </ListItemButton>
            )}
            <ListItemButton onClick={() => handleFlutterPicker("Camera")}>
              <ListItemIcon>
                <PhotoCameraIcon color="primary" />
              </ListItemIcon>
              <ListItemText primary="Camera" />
            </ListItemButton>
          </List>
        </Box>
      </Drawer>
    </ErrorBoundary>
  );
}

function FileUploadField({
  name,
  label,
  error,
  preview,
  uploading,
  setOpenPicker,
  galleryInputRef,
  cameraInputRef,
  handleDeleteLocalFile,
  handleWebSelect,
  handleFlutterPicker,
  openWebPicker,
  showSkeleton,
  canUpload,
  allowDelete,
  isImageUpload,
  acceptsPdf,
  hasInlinePickerActions,
}) {
  const cardCursor =
    uploading || !canUpload
      ? "not-allowed"
      : hasInlinePickerActions
        ? "default"
        : "pointer";

  const handlePdfClick = async () => {
    if (isFlutter()) {
      await sendToFlutter(
        "navigatetowebvieworiframe",
        preview.previewUrl,
        "CSEL",
        WEBVIEW_REDIRECTION_URL,
        WEBVIEW_REDIRECTION_URL,
        false,
      );
      return;
    }
    openPreviewWindow(preview.previewUrl);
  };

  const actionsNode = hasInlinePickerActions ? (
    <FileUploadActions
      acceptsPdf={acceptsPdf}
      isLocked={uploading}
      canUpload={canUpload}
      handleFlutterPicker={handleFlutterPicker}
      openWebPicker={openWebPicker}
    />
  ) : null;

  let content;
  if (showSkeleton || uploading) {
    content = (
      <Box sx={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
        <CircularProgress />
        <Typography variant="body2" sx={{ mt: 1 }}>
          {showSkeleton ? "Loading..." : "Uploading..."}
        </Typography>
      </Box>
    );
  } else if (preview) {
    content = (
      <FileUploadPreview
        preview={preview}
        showDelete={allowDelete}
        hasInlinePickerActions={hasInlinePickerActions}
        handleDeleteLocalFile={handleDeleteLocalFile}
        acceptsPdf={acceptsPdf}
        label={label}
        onPdfClick={handlePdfClick}
        actionsNode={actionsNode}
      />
    );
  } else {
    content = (
      <FileUploadEmpty
        label={label}
        isImageUpload={isImageUpload}
        acceptsPdf={acceptsPdf}
        actionsNode={actionsNode}
      />
    );
  }

  return (
    <>
      <label
        htmlFor={!isFlutter() && !hasInlinePickerActions ? name : undefined}
        style={{ display: "block", width: "100%" }}
      >
        <Box
          sx={{
            border: error ? "1px dashed red" : "1.5px dashed #B0BEC5",
            borderRadius: 3,
            minHeight: 190,
            width: "100%",
            background: canUpload
              ? "linear-gradient(180deg, #f9fcff 0%, #eef5fc 100%)"
              : "#ECEFF1",
            display: "flex",
            justifyContent: "center",
            alignItems: "center",
            cursor: cardCursor,
            opacity: canUpload ? 1 : 0.6,
            p: 2,
          }}
          onClick={(e) => {
            if (uploading || !canUpload || hasInlinePickerActions) return;
            if (isFlutter()) {
              e.preventDefault();
              setOpenPicker(true);
            }
          }}
        >
          {!isFlutter() && !uploading && (
            <>
              <input
                ref={galleryInputRef}
                type="file"
                id={name}
                accept={acceptsPdf ? "image/*,application/pdf" : "image/*"}
                hidden
                disabled={!canUpload}
                onChange={handleWebSelect}
              />
              {hasInlinePickerActions && (
                <input
                  ref={cameraInputRef}
                  type="file"
                  accept="image/*"
                  capture="environment"
                  hidden
                  disabled={!canUpload}
                  onChange={handleWebSelect}
                />
              )}
            </>
          )}
          {content}
        </Box>
      </label>

      {error && (
        <Typography align="center" color="error" mt={1}>
          {error.message}
        </Typography>
      )}
    </>
  );
}

// Hooks live in this inner component so they are not called inside the
// Controller render callback.
function FileUploadCardInner({ value, onChange, error, showAlert, ...props }) {
  const {
    name,
    label,
    uploadApi,
    finalUploadApi,
    category,
    subCategory,
    referenceId,
    uploadType,
    partyName,
    partyId,
    showSkeleton,
    choosedDoc,
    canUpload,
    uploadOnSelect,
    allowDelete,
    isImageUpload,
    acceptsPdf,
    hasInlinePickerActions,
    acceptedFileTypesLabel,
  } = props;

  const upload = useFileUploadCard({
    value,
    onChange,
    uploadApi,
    finalUploadApi,
    category,
    subCategory,
    referenceId,
    uploadType,
    choosedDoc,
    partyName,
    partyId,
    canUpload,
    uploadOnSelect,
    acceptsPdf,
    acceptedFileTypesLabel,
    showAlert,
  });

  return (
    <ErrorBoundary>
      <FileUploadField
        name={name}
        label={label}
        error={error}
        showSkeleton={showSkeleton}
        canUpload={canUpload}
        allowDelete={allowDelete}
        isImageUpload={isImageUpload}
        acceptsPdf={acceptsPdf}
        hasInlinePickerActions={hasInlinePickerActions}
        {...upload}
      />
      <FileUploadPicker
        open={upload.openPicker}
        onClose={() => upload.setOpenPicker(false)}
        acceptsPdf={acceptsPdf}
        handleFlutterPicker={upload.handleFlutterPicker}
      />
    </ErrorBoundary>
  );
}

function FileUploadCard({
  control,
  name,
  label,
  uploadApi,
  finalUploadApi,
  category,
  subCategory,
  referenceId,
  uploadType,
  partyName = "applicant",
  partyId = "",
  showSkeleton = false,
  choosedDoc = "",
  canUpload = true,
  uploadOnSelect = true,
  allowDelete = true,
  onlyImages = false,
  allowPdf,
  showPickerActions = false,
  disabled = false,
  showAlert,
}) {
  const isImageUpload =
    onlyImages ||
    uploadType === "pan" ||
    category === "SELFIE" ||
    category === "pan_document";

  const acceptsPdf = allowPdf ?? !isImageUpload;
  const hasInlinePickerActions = isImageUpload || showPickerActions;
  const acceptedFileTypesLabel = acceptsPdf ? "image or PDF files" : "image files";

  return (
    <Controller
      name={name}
      control={control}
      disabled={disabled}
      render={({ field: { onChange, value }, fieldState: { error } }) => (
        <FileUploadCardInner
          value={value}
          onChange={onChange}
          error={error}
          showAlert={showAlert}
          name={name}
          label={label}
          uploadApi={uploadApi}
          finalUploadApi={finalUploadApi}
          category={category}
          subCategory={subCategory}
          referenceId={referenceId}
          uploadType={uploadType}
          partyName={partyName}
          partyId={partyId}
          showSkeleton={showSkeleton}
          choosedDoc={choosedDoc}
          canUpload={canUpload}
          uploadOnSelect={uploadOnSelect}
          allowDelete={allowDelete}
          isImageUpload={isImageUpload}
          acceptsPdf={acceptsPdf}
          hasInlinePickerActions={hasInlinePickerActions}
          acceptedFileTypesLabel={acceptedFileTypesLabel}
        />
      )}
    />
  );
}

/* ------------------------------------------------------------------ */
/* FabScreenshotCaptureDialog                                          */
/* ------------------------------------------------------------------ */

const styles = {
  fab: {
    position: "fixed",
    right: 24,
    bottom: 24,
    zIndex: 1500,
  },
};

function fileToObjectUrl(file) {
  if (!file) return null;
  return URL.createObjectURL(file);
}

export default function FabScreenshotCaptureDialog({
  fabLabel = "Report issue",
  dialogTitle = "Raise a bug/issue",
  category = "SELFIE",
  subCategory = "screenshot",
  referenceId = "",
  uploadType = "screenshot",
  onSubmit,
  onlyFabOnCreateLoanPage = false,
  // When provided, dialog can be opened externally (e.g., from header menu)
  reportIssueOpen,
  setReportIssueOpen,
  // Values that used to come from Redux. Pass them from your project.
  userData = {}, // { emailID, mobileNo }
  userEmail = "", // reporter email (was auth.userInfo.userid)
  leadId = "", // was auth.leadData.lead_id
  loanType = "", // was auth.leadData.loan_type
  // Was config.JIRA_TICKET_RAISE + RAISE_JIRA_TICKET endpoint.
  jiraTicketUrl = DEFAULT_JIRA_TICKET_URL,
  jiraToken = import.meta.env.VITE_JIRA_TICKET_TOKEN,
  // Was API_DEFAULT_CC_RECIPIENTS.
  defaultCcRecipients = DEFAULT_CC_RECIPIENTS,
}) {
  const [open, setOpen] = useState(false);

  const [capturing, setCapturing] = useState(false);
  const [captureError, setCaptureError] = useState("");
  const [selectedFile, setSelectedFile] = useState(null);
  const [error, setError] = useState("");
  // Router location state (react-router keeps it in history.state.usr),
  // read directly so the component works without react-router too.
  const state = window?.history?.state?.usr;
  const { showAlert, alertNode } = useLocalAlert();
  const [ccEmail, setCcEmail] = useState("");
  const userEmailFromStore = userEmail;
  const leadIdFromRedux = leadId;

  const environmentLabel = useMemo(() => {
    const env = import.meta.env.VITE_APP_ENV;
    return env === "prod" ? "PROD" : "UAT";
  }, []);

  const path = window?.location?.pathname?.toLowerCase?.() || "";

  const pageLabel = useMemo(() => {
    const containsMatch = [
      { needle: "/create-loan", value: "QDE" },
      { needle: "/loan-application", value: "DDE" },
      { needle: "/eligibility", value: "DDE" },
      { needle: "/banking", value: "DDE" },
      { needle: "/employment", value: "DDE" },
      { needle: "/kyc/external", value: "DDE" },
      { needle: "/reference/add", value: "DDE" },
      { needle: "/add-visitor", value: "DDE" },
      {
        needle: "/recent-loan-application",
        value: "Recent Loan Applications",
      },
      { needle: "/dashboard-access", value: "Dashboard Access" },
      { needle: "/document-submission", value: "DDE" },
      { needle: "/other-documents/other", value: "DDE" },
      { needle: "/credit-queue", value: "DDE" },
      { needle: "/add-visit", value: "DDE" },
      { needle: "/loan-summary", value: "DDE" },
      { needle: "/user-profile", value: "Profile" },
      { needle: "/cmr-report/cmr", value: "DDE" },
    ];
    if (!path || path === "/") return "Dashboard";

    for (const { needle, value } of containsMatch) {
      if (path.includes(needle)) return value;
    }

    return "NA";
  }, [path]);

  // Loan type comes from the loanType prop (not from pathname).
  const inferredLoanType = loanType || state?.leadDetail?.loan_type;

  const computedTitleValue = useMemo(() => {
    const leadOrAppNo = leadIdFromRedux
      ? String(leadIdFromRedux)
      : state?.leadDetail?.application_no || undefined;
    // if (pageLabel !== "QDE" && pageLabel !== "DDE") {
    //   return `${environmentLabel} | ${pageLabel} ${inferredLoanType ? "|" : ""} ${inferredLoanType||""}`;
    // }
    return `${environmentLabel} | ${pageLabel} ${inferredLoanType ? "|" : ""} ${inferredLoanType || ""} ${leadOrAppNo ? "|" : ""} ${leadOrAppNo || ""}`;
  }, [leadIdFromRedux, environmentLabel, pageLabel, inferredLoanType]);

  const form = useForm({
    defaultValues: {
      evidence: null,
      title: computedTitleValue,
      reporterEmail: userEmailFromStore ?? "",
      ccEmails: [],
      issueDescription: "",
      cc_email: "",
    },
  });

  const { control, setValue, getValues } = form;

  const objectUrlRef = useRef(null);

  const shouldShowFab = useMemo(() => {
    if (!onlyFabOnCreateLoanPage) return true;
    return window?.location?.pathname?.includes("/create-loan");
  }, [onlyFabOnCreateLoanPage]);

  useEffect(() => {
    if (objectUrlRef.current) {
      URL.revokeObjectURL(objectUrlRef.current);
      objectUrlRef.current = null;
    }

    if (!selectedFile) return undefined;

    const url = fileToObjectUrl(selectedFile);
    objectUrlRef.current = url;

    return () => {
      if (objectUrlRef.current) {
        URL.revokeObjectURL(objectUrlRef.current);
        objectUrlRef.current = null;
      }
    };
  }, [selectedFile]);

  const handleCapture = useCallback(async () => {
    setCaptureError("");
    setCapturing(true);

    try {
      await new Promise((r) => setTimeout(r, 0));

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
        canvas.toBlob((b) => resolve(b), "image/png"),
      );

      if (!blob) {
        setCaptureError("Unable to capture screenshot. Please try again.");
        return;
      }

      const file = new File([blob], `screenshot_${Date.now()}.png`, {
        type: "image/png",
      });

      setSelectedFile(file);
      setValue("evidence", file);

      setOpen(true);
    } catch (e) {
      setCaptureError("Screenshot capture failed. Please try again.");
      console.error(e);
    } finally {
      setCapturing(false);
    }
  }, [setValue]);

  const handleAddManually = useCallback(
    (e) => {
      const file = e?.target?.files?.[0];
      e.target.value = "";
      if (!file) return;
      setSelectedFile(file);
      setValue("evidence", file);
    },
    [setValue],
  );

  const fileInputId = useMemo(() => `upload_evidence_0`, []);

  const handleClose = () => {
    setOpen(false);
    form.reset();

    setCaptureError("");
    if (objectUrlRef.current) {
      URL.revokeObjectURL(objectUrlRef.current);
      objectUrlRef.current = null;
    }

    setSelectedFile(null);

    // Reset react-hook-form fields.
    setValue("issueDescription", "");
    setValue("evidence", null);
    setReportIssueOpen(false);
  };

  const fileSubmit = useCallback(async () => {
    setCapturing(true);
    setCaptureError("");

    const issueDescriptionValue = getValues("issueDescription");
    const trimmedIssueDescription = issueDescriptionValue?.trim?.() ?? "";

    if (!trimmedIssueDescription) {
      await form.trigger("issueDescription");
      setCapturing(false);
      return;
    }

    const evidenceValue = getValues("evidence");
    if (!evidenceValue || !(evidenceValue instanceof File)) {
      setCaptureError("Please attach a screenshot/image before submitting.");
      setCapturing(false);
      return;
    }
    let isValid = true;
    let cc_mail = getValues("cc_email")
      .split(",")
      .map((mail) => mail.trim())
      .filter(Boolean);
    console.log("cc_mail", cc_mail);
    const emailRegex = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/;

    if (cc_mail?.length > 0) {
      for (const mail of cc_mail) {
        if (!emailRegex.test(mail)) {
          showAlert("error", `Invalid CC email: ${mail}`, "Error Message");
          setCapturing(false);
          return;
        }
      }
    }
    if (trimmedIssueDescription === "" || !trimmedIssueDescription) {
      return false;
    }
    const form_data = new FormData();
    const payload = {
      email: userData?.emailID ?? "",
      summary: computedTitleValue,
      description: trimmedIssueDescription,
      lead_application_no: leadIdFromRedux ? String(leadIdFromRedux) : "",
      app_stage_parent: pageLabel,
      zone: state?.leadDetail?.zone || "",
      source_branch: state?.leadDetail?.branch || "",
      contact_no: userData?.mobileNo,
      priority: "High",
      recipients: defaultCcRecipients.concat(cc_mail),
      attachment: evidenceValue ? evidenceValue.name : "",
    };
    form_data.append("data", JSON.stringify(payload));
    form_data.append("file", evidenceValue);

    try {
      let response = await fetch(
        jiraTicketUrl,
        {
          method: "POST",
          body: form_data,
          headers: {
            Authorization: `Bearer ${jiraToken}`,
          },
        },
      );

      const data = await response?.json();

      if (response?.status === 400) {
        showAlert("error", data?.detail?.message, "Error Message");
      }
      if (response?.status === 200) {
        showAlert(
          "success",
          `${(data?.ticket_key || data?.detail?.existing_tickets?.join(", ")) + ": Jira issue raised successfully. Please check your email for updates."}`,
          "Success Message",
        );
      }
      onSubmit?.(evidenceValue);
      form.reset();
      setCapturing(false);
      handleClose();
    } catch (e) {
      setCaptureError("Failed to raise issue. Please try again.");
      console.error(e);
      setCapturing(false);
    }
  }, [
    form,
    getValues,
    onSubmit,
    computedTitleValue,
    leadIdFromRedux,
    userData,
  ]);

  // When opened externally (e.g., via header menu), still render dialog
  // even if fab isn't shown.
  const shouldRenderFab = shouldShowFab;
  const shouldRenderDialog = Boolean(reportIssueOpen) || shouldShowFab;

  useEffect(() => {
    if (reportIssueOpen) {
      handleCapture();
    }
  }, [reportIssueOpen])

  if (!shouldRenderFab && !shouldRenderDialog) return null;


  return (
    <>

      <Dialog
        open={open}
        onClose={handleClose}
        fullWidth
        maxWidth="sm"
      >
        <DialogTitle padding={"13px 13px !important"}>
          {dialogTitle}
        </DialogTitle>

        <DialogContent>
          <Stack spacing={2}>
            <Box>
              <input
                id={fileInputId}
                type="file"
                accept="image/*,application/pdf"
                hidden
                onChange={handleAddManually}
              />
            </Box>

            <Stack spacing={2}>
              <Stack direction="row" spacing={2}>
                <TextField
                  fullWidth
                  label="Title"
                  value={computedTitleValue}
                  disabled
                  required
                  style={{ padding: "10px 10px !important" }}
                />
              </Stack>

              <Controller
                name="cc_email"
                control={control}
                defaultValue=""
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
                name="issueDescription"
                control={control}
                defaultValue=""
                rules={{ required: true }}
                render={({ field, fieldState: { error } }) => (
                  <TextField
                    {...field}
                    fullWidth
                    label="Issue Description"
                    required
                    multiline
                    minRows={3}
                    placeholder="Enter any additional Issue Description..."
                    error={Boolean(error)}
                    helperText={error ? "Issue Description is required" : ""}
                  />
                )}
              />
            </Stack>

            <FileUploadCard
              control={control}
              name="evidence"
              label="Screenshot"
              category={category}
              subCategory={subCategory}
              referenceId={referenceId}
              uploadType={uploadType}
              canUpload={true}
              uploadOnSelect={false}
              allowDelete={true}
              onlyImages={true}
              allowPdf={false}
              uploadApi={null}
              finalUploadApi={null}
              disabled={false}
              showAlert={showAlert}
            />
            {captureError ? (
              <Typography color="error" variant="body2">
                {captureError}
              </Typography>
            ) : null}
          </Stack>
        </DialogContent>

        <DialogActions
          sx={{ px: 2.5, pb: 2.5 }}
          disabled={capturing}
        >
          <Button onClick={handleClose} variant="outlined">
            Cancel
          </Button>

          <Button
            onClick={fileSubmit}
            variant="contained"
            loading={capturing}
          >
            Submit
          </Button>
        </DialogActions>
      </Dialog>
      {alertNode}
    </>
  );
}