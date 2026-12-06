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
      src: "/assets/decor/garland-ornaments.png",
      width: 2048,
      height: 2048,
    },
  },
  illustrations: {
    postboxLetter: {
      src: "/assets/illustrations/postbox-letter.png",
      width: 2048,
      height: 2048,
    },
    snowCatEmpty: {
      src: "/assets/illustrations/snow-cat-empty.png",
      width: 2048,
      height: 2048,
    },
    snowCatsGroup: {
      src: "/assets/illustrations/snow-cats-group.png",
      width: 2048,
      height: 2048,
    },
    wishReceived: {
      src: "/assets/illustrations/wish-received.png",
      width: 2048,
      height: 2048,
    },
    reportReceived: {
      src: "/assets/illustrations/report-received.png",
      width: 2048,
      height: 2048,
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
