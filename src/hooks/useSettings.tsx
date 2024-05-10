import { useStorage } from "@plasmohq/storage/dist/hook";
import { storage } from "~storage";

export const useSettings = () => {
  const [settings, setSettings] = useStorage({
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
