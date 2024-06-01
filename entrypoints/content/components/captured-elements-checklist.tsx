import { useEffect, useState } from "react";
import {
  CheckIcon,
  ExclamationTriangleIcon,
  ReloadIcon,
} from "@radix-ui/react-icons";

import { cn } from "@acme/ui";

import { useStorage } from "../../../hooks/useStorage";
import { capturedElementsItem } from "../../../utils/storage";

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
  const [capturedElements, setCapturedElements] = useStorage(
    "capturedElements",
    capturedElementsItem,
  );

  return (
    <div className="flex w-96 flex-col justify-center p-4">
      <h1 className="flex items-center text-lg font-semibold">
        <ExclamationTriangleIcon className="mr-1" />
        We're missing a couple of things before we can display search results
      </h1>
      <ul className="pt-4">
        {Object.entries(capturedElements ?? {}).map(([key, value]) => (
          <li
            key={key}
            className={cn(
              "flex items-center",
              Boolean(value) && "text-green-700",
            )}
          >
            {value ? (
              <CheckIcon className="mr-1 text-green-700" />
            ) : (
              <ReloadIcon className="mr-1 animate-spin" />
            )}
            <label>{getLabels(key)}</label>
          </li>
        ))}
      </ul>
      <p className="pt-6">
        Browse Twitter a bit more (load up your timeline) then come back here!
      </p>
    </div>
  );
}
