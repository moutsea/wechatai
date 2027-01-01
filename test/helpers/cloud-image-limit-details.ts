// Persisted fields returned by cloud.task after each result-image limit is exceeded.
export const imageLimitDetails = {
  credits: {
    status: "failed",
    error: "本次输入或结果图片超过单次 credits 上限，未扣 credits。请减少输入、返回图片，或提高上限后重新发送。",
  },
  images: {
    status: "failed",
    error: "返回图片数量超过本次上限，未扣 credits。请减少返回图片后重新发送。",
  },
} as const;
