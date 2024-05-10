import { useStorage } from "@plasmohq/storage/dist/hook";
import { Button } from "~components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "~components/ui/dialog";
import { ScrollArea } from "~components/ui/scroll-area";
import { localStorage } from "~storage";

const DebugDialog = () => {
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

  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="link" className="h-auto p-0 text-[rgb(29,155,240)]">
          Debuggg
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-xl">
        <ScrollArea className="max-h-[80vh]">
          <DialogHeader>
            <DialogTitle>Debug</DialogTitle>
          </DialogHeader>
          <div className="space-y-2">
            <div>
              <div>Tweet Without Photo Element</div>
              <div
                dangerouslySetInnerHTML={{ __html: tweetWithoutPhotoElement }}
              ></div>
            </div>
            <div>
              <div>Tweet with Photo Element</div>
              <div
                dangerouslySetInnerHTML={{ __html: tweetWithPhotoElement }}
              ></div>
            </div>
            <div>
              <div>Verified Badge Element</div>
              <div
                dangerouslySetInnerHTML={{ __html: verifiedBadgeElement }}
              ></div>
            </div>
            <div>
              <div>Gold Verified Badge Element</div>
              <div
                dangerouslySetInnerHTML={{ __html: goldVerifiedBadgeElement }}
              ></div>
            </div>
            <div>
              <div>Avatar Element</div>
              <div dangerouslySetInnerHTML={{ __html: avatarElement }}></div>
            </div>
            <div>
              <div>Loading Element</div>
              <div dangerouslySetInnerHTML={{ __html: loadingElement }}></div>
            </div>
          </div>
        </ScrollArea>
      </DialogContent>
    </Dialog>
  );
};

export default DebugDialog;
