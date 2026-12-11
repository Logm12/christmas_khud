export interface AssetMeta {
  readonly src: string;
  readonly width: number;
  readonly height: number;
}

export const ASSETS = {
  backgrounds: {
    gridPaper: {
      src: "/assets/backgrounds/grid-paper.png",
      width: 370,
      height: 320,
    },
  },
  decor: {
    garlandOrnaments: {
      src: "/assets/decor/garland-ornaments.webp",
      width: 1200,
      height: 489,
    },
  },
  illustrations: {
    warmWinterQr: {
      src: "/assets/campaign/warm-winter-qr.png",
      width: 512,
      height: 512,
    },
    postboxLetter: {
      src: "/assets/illustrations/postbox-letter.webp",
      width: 960,
      height: 723,
    },
    snowCatEmpty: {
      src: "/assets/illustrations/snow-cat-empty.webp",
      width: 640,
      height: 550,
    },
    snowCatsGroup: {
      src: "/assets/illustrations/snow-cats-group.webp",
      width: 720,
      height: 476,
    },
    wishReceived: {
      src: "/assets/illustrations/wish-received.webp",
      width: 560,
      height: 507,
    },
    reportReceived: {
      src: "/assets/illustrations/report-received.webp",
      width: 560,
      height: 507,
    },
  },
  icons: {
    snowflake: {
      src: "/assets/icons/snowflake.svg",
      width: 512,
      height: 512,
    },
    stringLights: {
      src: "/assets/icons/string-lights.svg",
      width: 512,
      height: 512,
    },
    emptyWish: {
      src: "/assets/icons/empty-wish.svg",
      width: 512,
      height: 512,
    },
    heart: {
      src: "/assets/icons/heart.svg",
      width: 512,
      height: 512,
    },
    lightSpark: {
      src: "/assets/icons/light-spark.svg",
      width: 512,
      height: 512,
    },
    reportFlag: {
      src: "/assets/icons/report-flag.svg",
      width: 512,
      height: 512,
    },
    sendWish: {
      src: "/assets/icons/send-wish.svg",
      width: 512,
      height: 512,
    },
  },
} as const satisfies Record<string, Record<string, AssetMeta>>;
