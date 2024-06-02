import { useEffect, useState } from "react";
import {
  CheckIcon,
  ExclamationTriangleIcon,
  ReloadIcon,
} from "@radix-ui/react-icons";
import { omit } from "remeda";

import { cn } from "@acme/ui";
import { NonIdealState } from "@acme/ui/shared/non-ideal-state";

import { useStorage } from "../../../hooks/useStorage";
import type { CapturedElements } from "../../../utils/storage";
import {
  capturedElementsItem,
  capturedElementsItemDefaultValue,
} from "../../../utils/storage";

const getLabels = (element: string) => {
  if (element === "tweetWithoutPhotoElement") {
    return "A tweet without photo";
  }
  if (element === "tweetWithPhotoElement") {
    return "A tweet with photo";
  }
  if (element === "tweetWithVideoElement") {
    return "A tweet with video";
  }
  if (element === "verifiedBadgeElement") {
    return "A verified badge";
  }
  if (element === "silverVerifiedBadgeElement") {
    return "A silver verified badge";
  }
  if (element === "goldVerifiedBadgeElement") {
    return "A gold verified badge";
  }
  if (element === "avatarElement") {
    return "An avatar";
  }
  if (element === "loadingElement") {
    return "A loading spinner";
  }
};

export default function CapturedElementsChecklist() {
  const [capturedElements] = useStorage(
    "capturedElements",
    capturedElementsItem,
  );

  return (
    <NonIdealState
      title="We're missing a couple of things before we can display search results"
      description={
        <ul className="pt-4">
          {Object.keys(
            omit(capturedElementsItemDefaultValue, [
              "silverVerifiedBadgeElement",
              "goldVerifiedBadgeElement",
            ]),
          ).map((key) => (
            <li
              key={key}
              className={cn(
                "flex items-center",
                Boolean(
                  capturedElements.data?.[key as keyof CapturedElements],
                ) && "text-green-700",
              )}
            >
              {capturedElements.data?.[key as keyof CapturedElements] ? (
                <CheckIcon className="mr-1 text-green-700" />
              ) : (
                <ReloadIcon className="mr-1 animate-spin" />
              )}
              <label>{getLabels(key)}</label>
            </li>
          ))}
        </ul>
      }
      action="Browse Twitter a bit more (load up your timeline) then come back
            here!"
    ></NonIdealState>
  );
}
