import type { RecipientConsentStatus, ReportReason, WishStatus } from "@/shared/contracts";

export type Locale = "vi" | "en";

export const DEFAULT_LOCALE: Locale = "vi";
export const LOCALE_STORAGE_KEY = "winter-lights-locale";

export interface Dictionary {
  meta: {
    title: string;
    description: string;
  };
  common: {
    brand: string;
    subtitle: string;
    languageLabel: string;
    switchToEn: string;
    switchToVi: string;
    statusReady: string;
  };
  theme: {
    lightLabel: string;
    darkLabel: string;
    switchToDark: string;
    switchToLight: string;
  };
  nav: {
    home: string;
    wall: string;
    christmasTree: string;
    giftHunt: string;
    send: string;
    sendCta: string;
    warmWinter: string;
    rules: string;
    rulesFull: string;
    primaryLabel: string;
    menuOpen: string;
    menuClose: string;
    skipToContent: string;
    homeLink: string;
  };
  footer: {
    tagline: string;
    organizer: string;
    credits: string;
  };
  ui: {
    close: string;
    retry: string;
    loading: string;
    sending: string;
    required: string;
    dismiss: string;
    characters: string;
    notifications: string;
    emptyTitle: string;
    emptyDescription: string;
    errorTitle: string;
    errorDescription: string;
  };
  countdown: {
    heading: string;
    targetNote: string;
    days: string;
    hours: string;
    minutes: string;
    seconds: string;
    completedTitle: string;
    completedBody: string;
    loading: string;
    errorMessage: string;
  };
  home: {
    heroTitle: string;
    heroSubtitle: string;
    primaryCta: string;
    secondaryCta: string;
    warmWinterLink: string;
    rulesLink: string;
    storyStripTitle: string;
    storyStripBody: string;
    storyStripCta: string;
    activitiesTitle: string;
    treeCardTitle: string;
    treeCardBody: string;
    treeCardCta: string;
    huntCardTitle: string;
    huntCardBody: string;
    huntCardCta: string;
  };
  warmWinter: {
    pageTitle: string;
    scene1Eyebrow: string;
    scene1Title: string;
    scene1Cta: string;
    scene2Eyebrow: string;
    scene2Title: string;
    scene2Body: string;
    scene3Eyebrow: string;
    scene3Title: string;
    scene3Body: string;
    scene4Eyebrow: string;
    scene4Title: string;
    qrPlaceholderBadge: string;
    qrPlaceholderCaption: string;
    donationPendingNotice: string;
    officialSourceLabel: string;
    recipientUnitLabel: string;
    accountHolderLabel: string;
    transferNoteLabel: string;
    backToWall: string;
    backToHome: string;
  };
  send: {
    pageTitle: string;
    backHome: string;
    privacyTitle: string;
    privacyPoints: [string, string, string];
    fields: {
      titleLabel: string;
      titlePlaceholder: string;
      messageLabel: string;
      messagePlaceholder: string;
      senderNicknameLabel: string;
      senderNicknamePlaceholder: string;
      senderRealNameLabel: string;
      senderRealNamePlaceholder: string;
      recipientNicknameLabel: string;
      recipientNicknamePlaceholder: string;
      recipientRealNameLabel: string;
      recipientRealNamePlaceholder: string;
      recipientEmailLabel: string;
      recipientEmailPlaceholder: string;
      recipientEmailHint: string;
      consentLabel: string;
      consentHint: string;
    };
    clearButton: string;
    clearModalTitle: string;
    clearModalBody: string;
    clearModalConfirm: string;
    clearModalCancel: string;
    submitButton: string;
    submittingButton: string;
  };
  received: {
    title: string;
    subtitle: string;
    body: string;
    viewWall: string;
    sendAnother: string;
    warmWinterLink: string;
    directTitle: string;
    directBody: string;
    directCta: string;
  };
  wall: {
    pageTitle: string;
    backHome: string;
    sendCta: string;
    beforeRevealBanner: string;
    afterRevealBanner: string;
    fromPrefix: string;
    toPrefix: string;
    secretIdentityNote: string;
    unverifiedRecipientNote: string;
    likeLabel: string;
    unlikeLabel: string;
    reportLabel: string;
    loadMore: string;
    loadingMore: string;
    emptyCta: string;
  };
  report: {
    modalTitle: string;
    reasons: Record<ReportReason, string>;
    detailsLabel: string;
    detailsPlaceholder: string;
    submit: string;
    submitting: string;
    cancel: string;
    successTitle: string;
    successBody: string;
  };
  rules: {
    pageTitle: string;
    backHome: string;
    sections: Array<{
      title: string;
      body: string;
    }>;
    returnHome: string;
  };
  admin: {
    loginTitle: string;
    usernameLabel: string;
    usernamePlaceholder: string;
    passwordLabel: string;
    passwordPlaceholder: string;
    loginButton: string;
    loggingInButton: string;
    loginRequiredError: string;
    invalidCredentialsError: string;
    dashboardTitle: string;
    logoutButton: string;
    tabWishes: string;
    tabReports: string;
    statusLabels: Record<Exclude<WishStatus, "deleted">, string>;
    consentLabels: Record<RecipientConsentStatus, string>;
    senderLabel: string;
    recipientLabel: string;
    emailProvided: string;
    emailNotProvided: string;
    senderConsentYes: string;
    senderConsentNo: string;
    reportCountLabel: string;
    reportReasonPrefix: string;
    actions: {
      approve: string;
      reject: string;
      hide: string;
      delete: string;
      retain: string;
      resendConsent: string;
    };
    confirmTitle: string;
    confirmBody: Record<"reject" | "hide" | "delete", string>;
    confirmSubmit: string;
    confirmCancel: string;
    emptyWishes: string;
    emptyReports: string;
    actionSuccess: string;
    resendConsentSuccess: string;
    resendConsentSkipped: string;
    sessionExpired: string;
    loadMore: string;
  };
  consent: {
    pageTitle: string;
    subtitle: string;
    loading: string;
    wishTitleLabel: string;
    fromNicknameLabel: string;
    toNicknameLabel: string;
    christmasNoteBefore: string;
    christmasNoteAfter: string;
    confirmButton: string;
    confirmingButton: string;
    declineButton: string;
    decliningButton: string;
    verifiedTitle: string;
    verifiedBodyBefore: string;
    verifiedBodyAfter: string;
    declinedTitle: string;
    declinedBody: string;
    expiredTitle: string;
    expiredBody: string;
    invalidTitle: string;
    invalidBody: string;
    viewWall: string;
    backHome: string;
  };
  tree: {
    pageTitle: string;
    subtitle: string;
    backHome: string;
    canvasLabel: string;
    canopyHint: string;
    countLabel: string;
    limitReached: string;
    topperLabel: string;
    toppers: Record<"star" | "snowflake" | "bow", string>;
    lightsOn: string;
    lightsOff: string;
    undo: string;
    reset: string;
    resetModalTitle: string;
    resetModalBody: string;
    resetConfirm: string;
    resetCancel: string;
    removeSelected: string;
    exportPng: string;
    exportSuccess: string;
    exportError: string;
    paletteTitle: string;
    placeOnTree: string;
    unlockSectionTitle: string;
    lockedHint: string;
    playToUnlockCta: string;
    categories: Record<
      "all" | "star" | "bauble" | "bell" | "ribbon" | "light" | "snow",
      string
    >;
    ornaments: Record<
      | "gold-star"
      | "crimson-bauble"
      | "frost-bauble"
      | "pine-bauble"
      | "golden-bell"
      | "crimson-ribbon"
      | "warm-light"
      | "frost-snow"
      | "aurora-snowflake"
      | "velvet-gift-charm"
      | "winter-lantern"
      | "crystal-bell-chime",
      string
    >;
    keyboardHint: string;
    ctaSendTitle: string;
    ctaSendBody: string;
    ctaSendButton: string;
    ctaHuntTitle: string;
    ctaHuntBody: string;
    ctaHuntButton: string;
  };
  giftHunt: {
    pageTitle: string;
    subtitle: string;
    backHome: string;
    instructionsTitle: string;
    instructionsBody: string;
    modeStandardTitle: string;
    modeStandardBody: string;
    modeAccessibleTitle: string;
    modeAccessibleBody: string;
    reducedMotionNote: string;
    startButton: string;
    pauseButton: string;
    resumeButton: string;
    pausedHeading: string;
    pausedBody: string;
    scoreLabel: string;
    bestScoreLabel: string;
    timeLeftLabel: string;
    untimedLabel: string;
    catchGiftLabel: string;
    keyboardCatchHint: string;
    arenaLabel: string;
    milestonesTitle: string;
    milestoneScoreLabel: string;
    unlockedBadge: string;
    lockedBadge: string;
    resultHeading: string;
    resultScoreLine: string;
    newlyUnlockedTitle: string;
    noNewUnlockNote: string;
    playAgain: string;
    decorateTreeCta: string;
    sendWishCta: string;
  };
  preview: {
    title: string;
    note: string;
    sections: {
      typography: string;
      colors: string;
      buttons: string;
      form: string;
      cards: string;
      feedback: string;
      states: string;
      motion: string;
      assets: string;
    };
    buttons: {
      primary: string;
      secondary: string;
      ghost: string;
      loading: string;
      disabled: string;
    };
    form: {
      titleLabel: string;
      titlePlaceholder: string;
      wishLabel: string;
      wishPlaceholder: string;
      wishErrorLabel: string;
      wishError: string;
      consentLabel: string;
      consentHint: string;
    };
    card: {
      toLabel: string;
      body: string;
      fromLabel: string;
      reportAction: string;
    };
    feedback: {
      openModal: string;
      modalTitle: string;
      modalBody: string;
      modalConfirm: string;
      toastSuccess: string;
      toastError: string;
      toastInfo: string;
      toastSuccessMessage: string;
      toastErrorMessage: string;
      toastInfoMessage: string;
    };
    motion: {
      revealHeading: string;
      revealBody: string;
    };
  };
}
