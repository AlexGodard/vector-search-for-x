import { useStorage } from "@plasmohq/storage/dist/hook";
import { Button } from "~components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "~components/ui/dialog";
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
        <DialogHeader>
          <DialogTitle>Debug</DialogTitle>
          <div className="space-y-2">
            <div>
              <div>Tweet Without Photo Element</div>
              <div
                dangerouslySetInnerHTML={{ __html: tweetWithoutPhotoElement }}
              ></div>
              {div && (
                <ul>
                  <li>
                    element.querySelectorAll('div[data-testid="Tweet-User-Avatar"]').length
                    === 1:
                    {div?.querySelectorAll(
                      'div[data-testid="Tweet-User-Avatar"]',
                    ).length === 1}
                  </li>
                  <li>hasOnlyOneText: ${}</li>
                  <li>Check if the tweet element is correct</li>
                </ul>
              )}
            </div>
            <div>
              <div>Tweet With Photo Element</div>
              <div
                dangerouslySetInnerHTML={{ __html: tweetWithPhotoElement }}
              ></div>
            </div>
          </div>
        </DialogHeader>
      </DialogContent>
    </Dialog>
  );
};
