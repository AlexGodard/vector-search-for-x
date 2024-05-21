import { useStorage } from "@plasmohq/storage/dist/hook";
import { localStorage, storage } from "~storage";

export const useCapturedDOMElements = () => {
  const [tweetWithoutPhotoElement] = useStorage({
    key: "tweetWithoutPhotoElement",
    instance: localStorage,
  });
  const [tweetWithPhotoElement] = useStorage({
    key: "tweetWithPhotoElement",
    instance: localStorage,
  });
  const [verifiedBadgeElement] = useStorage({
    key: "verifiedBadge",
    instance: localStorage,
  });
  const [goldVerifiedBadgeElement] = useStorage({
    key: "goldVerifiedBadge",
    instance: localStorage,
  });
  const [avatarElement] = useStorage({
    key: "avatarElement",
    instance: localStorage,
  });
  const [loadingElement] = useStorage({
    key: "loadingElement",
    instance: localStorage,
  });

  return {
    tweetWithoutPhotoElement,
    tweetWithPhotoElement,
    verifiedBadgeElement,
    goldVerifiedBadgeElement,
    avatarElement,
    loadingElement,
  };
};
