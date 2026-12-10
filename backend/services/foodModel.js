// Food recognition that runs on this server: free, no API key, photos never leave the machine.
import { fileURLToPath } from "node:url";

const MODEL = "onnx-community/swin-finetuned-food101-ONNX"; // 101 common dishes, 89 MB
const CACHE_DIR = fileURLToPath(new URL("../.models", import.meta.url));
const fail = (status, message) => Object.assign(new Error(message), { status });

let loading = null;

/** Loads the model once. The first run downloads it into backend/.models. */
function loadModel() {
  loading ??= import("@huggingface/transformers")
    .then(async ({ env, pipeline, RawImage }) => {
      env.cacheDir = CACHE_DIR;
      return { classify: await pipeline("image-classification", MODEL, { dtype: "q8" }), RawImage };
    })
    .catch((err) => {
      loading = null; // allow a retry
      console.error("[backend] food model failed to load:", err.message);
      throw fail(503, "The food model isn't ready. Check your internet and try again.");
    });
  return loading;
}

/** Returns the model's best guesses: [{ name, confidence }], most likely first. */
export async function identifyFood(image, mimeType) {
  const { classify, RawImage } = await loadModel();
  let picture;
  try {
    picture = await RawImage.fromBlob(new Blob([image], { type: mimeType }));
  } catch {
    throw fail(400, "Couldn't read this photo. Try a JPG or PNG.");
  }
  const guesses = await classify(picture, { top_k: 4 });
  return guesses.map((g) => ({ name: g.label.replace(/_/g, " "), confidence: Math.round(g.score * 1000) / 10 }));
}
