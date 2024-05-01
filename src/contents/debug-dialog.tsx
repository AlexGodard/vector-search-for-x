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

export const DebugDialog = () => {
  const [tweetWithoutPhotoElement] = useStorage({
    key: "tweetWithoutPhotoElement",
    instance: localStorage,
  });
  const [tweetWithPhotoElement] = useStorage({
    key: "tweetWithPhotoElement",
    instance: localStorage,
  });

  const getTweetWithoutPhotoElement = () => {
    const tempDiv = document.createElement("div");
    tempDiv.innerHTML = tweetWithoutPhotoElement;
    return tempDiv.firstChild as HTMLDivElement;
  };

  const div = tweetWithoutPhotoElement ? getTweetWithoutPhotoElement() : null;

  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="link" className="h-auto p-0 text-[rgb(29,155,240)]">
          Debug
        </Button>
      </DialogTrigger>
      <DialogContent>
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
          </div>
        </ScrollArea>
      </DialogContent>
    </Dialog>
  );
};
