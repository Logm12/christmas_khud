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
  nav: {
    home: string;
    wall: string;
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
