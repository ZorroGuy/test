/* eslint-disable react/prop-types */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import html2canvas from "html2canvas";
import {
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Fab,
  Stack,
  Typography,
  TextField,
} from "@mui/material";
import { Controller, useForm } from "react-hook-form";
import FileUploadCard from "@/components/elements/FileUploadCard";
import ErrorBoundary from "@/components/common/ErrorBoundary";
import { config } from "@/config/config";
import { useLocation } from "react-router-dom";
import { API_DEFAULT_CC_RECIPIENTS } from "../../constants/appConstants";
import { useAlert } from "@/context/AlertContext";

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
}) {
  const [open, setOpen] = useState(false);

  const [capturing, setCapturing] = useState(false);
  const [captureError, setCaptureError] = useState("");
  const [selectedFile, setSelectedFile] = useState(null);
  const [error, setError] = useState("");
  const { state } = useLocation();
  const { showAlert } = useAlert();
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
      return;
    }

    const evidenceValue = getValues("evidence");
    if (!evidenceValue || !(evidenceValue instanceof File)) {
      setCaptureError("Please attach a screenshot/image before submitting.");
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
      recipients: API_DEFAULT_CC_RECIPIENTS.concat(cc_mail),
      attachment: evidenceValue ? evidenceValue.name : "",
    };
    form_data.append("data", JSON.stringify(payload));
    form_data.append("file", evidenceValue);

    try {
      let response = await fetch(
        config.JIRA_TICKET_RAISE +
        config.API_ENDPOINTS.JIRA_TICKET.RAISE_JIRA_TICKET,
        {
          method: "POST",
          body: form_data,
          headers: {
            Authorization: `Bearer ${import.meta.env.VITE_JIRA_TICKET_TOKEN}`,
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
    </>
  );
}