import { ReloadIcon } from "@radix-ui/react-icons";

import { Button } from "@acme/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@acme/ui/dialog";
import { ScrollArea } from "@acme/ui/scroll-area";

import { useStorage } from "../../../hooks/useStorage";
import { capturedElementsItem } from "../../../utils/storage";

const DebugDialog = () => {
  const [capturedElements] = useStorage(
    "capturedElements",
    capturedElementsItem,
  );

  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="link" className="h-auto p-0 text-[rgb(29,155,240)]">
          Debug
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-xl">
        <ScrollArea className="max-h-[80vh]">
          <DialogHeader>
            <DialogTitle>Debug</DialogTitle>
          </DialogHeader>
          <div className="space-y-2">
            {capturedElements.isLoading && <ReloadIcon className="size-16" />}
            {capturedElements.isError && (
              <div className="text-red-500">
                {capturedElements.error.message}
              </div>
            )}
            {capturedElements.isSuccess && (
              <>
                <div>
                  <div>Tweet Without Photo Element</div>
                  {capturedElements.data.tweetWithoutPhotoElement && (
                    <div
                      dangerouslySetInnerHTML={{
                        __html: capturedElements.data.tweetWithoutPhotoElement,
                      }}
                    ></div>
                  )}
                </div>
                <div>
                  <div>Tweet with Photo Element</div>
                  {capturedElements.data.tweetWithPhotoElement && (
                    <div
                      dangerouslySetInnerHTML={{
                        __html: capturedElements.data.tweetWithPhotoElement,
                      }}
                    ></div>
                  )}
                </div>
                <div>
                  <div>Tweet with Video Element</div>
                  {capturedElements.data.tweetWithVideoElement && (
                    <div
                      dangerouslySetInnerHTML={{
                        __html: capturedElements.data.tweetWithVideoElement,
                      }}
                    ></div>
                  )}
                </div>
                <div>
                  <div>Verified Badge Element</div>
                  {capturedElements.data.verifiedBadgeElement && (
                    <div
                      dangerouslySetInnerHTML={{
                        __html: capturedElements.data.verifiedBadgeElement,
                      }}
                    ></div>
                  )}
                </div>
                <div>
                  <div>Silver Verified Badge Element</div>
                  {capturedElements.data.silverVerifiedBadgeElement && (
                    <div
                      dangerouslySetInnerHTML={{
                        __html:
                          capturedElements.data.silverVerifiedBadgeElement,
                      }}
                    ></div>
                  )}
                </div>
                <div>
                  <div>Gold Verified Badge Element</div>
                  {capturedElements.data.goldVerifiedBadgeElement && (
                    <div
                      dangerouslySetInnerHTML={{
                        __html: capturedElements.data.goldVerifiedBadgeElement,
                      }}
                    ></div>
                  )}
                </div>
                <div>
                  <div>Avatar Element</div>
                  {capturedElements.data.avatarElement && (
                    <div
                      dangerouslySetInnerHTML={{
                        __html: capturedElements.data.avatarElement,
                      }}
                    ></div>
                  )}
                </div>
                <div>
                  <div>Loading Element</div>
                  {capturedElements.data.loadingElement && (
                    <div
                      dangerouslySetInnerHTML={{
                        __html: capturedElements.data.loadingElement,
                      }}
                    ></div>
                  )}
                </div>
              </>
            )}
          </div>
        </ScrollArea>
      </DialogContent>
    </Dialog>
  );
};

export default DebugDialog;
