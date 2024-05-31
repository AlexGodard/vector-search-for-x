import { useStorage } from "@plasmohq/storage/hook";
import type { Settings } from "~shared/settings";
import { storage } from "~storage";

export const useSettings = () => {
  const [settings, setSettings] = useStorage<Settings>({
    key: "settings",
    instance: storage,
  });

  // const actualSettings = settings || {
  //   displayScores: true,
  //   openaiApiKey: "",
  //   openaiEmbeddingModel: "text-embedding-3-large",
  //   maxNumberOfResults: 10,
  //   hideResultsUnder: 0.1,
  // };

  return [settings, setSettings];
};
