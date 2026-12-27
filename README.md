# n8n AI Video & Ecommerce Poster Workflows (ClipRelay AI)

Three importable **n8n** JSON automation workflows for transparent ecommerce packshots, bilingual campaign posters, batch 720p short videos with native audio, and human-in-the-loop `480p` draft-to-`1080p` video mastering via [ClipRelay AI](https://cliprelayai.com).

- **Pay-as-you-go wallet:** starts at `$5`, `$0/month` subscription, `0%` top-up fee, and `100%` automatic refund on failed tasks.
- **Zero hardcoded keys:** every HTTP Request node reads `{{ $env.CLIPRELAY_API_KEY }}` from your n8n environment.

## Included Workflows

### 1. `workflows/01-ecommerce-transparent-packshot-and-poster.json`
**Pipeline:** Raw SKU reference photo -> native transparent-background PNG packshot (`gpt-image-2.6`) -> styled campaign poster (`seedream-5.5`).
- Calls `POST https://cliprelayai.com/v1/images/generations` with `model: "gpt-image-2.6"` and `background: "transparent"` (`2k` = **$0.019**, `$0` reference image surcharge up to 16 images).
- Passes the isolated PNG URL directly into `seedream-5.5` (`2k` = **$0.0198** + **$0.006** for 1 reference image = **$0.0258**) to compose a commercial poster (`$0.0448` combined per SKU at 2K).

### 2. `workflows/02-muse-video-2-batch-audio-shorts.json`
**Pipeline:** Batch prompt list -> sequential submission to `POST /v1/video/generations` (`muse-video-2`) -> `Wait` + `GET /v1/tasks/{id}` polling loop -> completed MP4 collection.
- Uses `muse-video-2` at **`$0.018/s`** (`720p` with native synchronized audio, `4–30s`, up to 10 reference images at `$0` surcharge).
- A 6-second 9:16 vertical short with audio costs **`$0.108`**.

### 3. `workflows/03-kling-4-5-preview-480p-review-to-1080p.json`
**Pipeline:** Start/end keyframe shot -> `480p` draft render (`$0.046/s`) -> n8n `Wait` webhook human approval gate -> automatic `1080p` master render (`$0.159/s`) only when approved.
- Screens motion, framing, and audio timing in `480p` first (an 8-second draft costs **`$0.368`** instead of **`$1.272`** in `1080p`).
- Pauses at `Wait for Human Review Webhook` until a reviewer calls the n8n resume URL with `?approved=true`, preventing wasted `1080p` spend on rejected takes.
- Enforces `kling-4.5-preview` resolution rules (`480p` and `1080p` only; `720p` is not supported on `kling-4.5-preview`).

## Reference Model Specs & Retail USD Pricing

### Video Models (`POST /v1/video/generations` + `GET /v1/tasks/{id}`)

| Model | Duration | Supported Tiers & USD / sec | Highlights |
| --- | --- | --- | --- |
| `happywan` | `4–45s` | `480p` **$0.029/s** · `720p` **$0.058/s** · `1080p` **$0.116/s** | Up to **70** multimodal references (`50` images + `10` videos + `10` audios), start/end frames, native audio |
| `muse-video-2` | `4–30s` | `720p` **$0.018/s** | Native audio, up to **10** reference images (`$0` surcharge), 8 aspect ratios |
| `kling-4.5-preview` | `4–45s` | `480p` **$0.046/s** · `1080p` **$0.159/s** *(no `720p`)* | Start/end frames, native audio, `480p` draft -> `1080p` master |
| `seedance-2.5` | `4–30s` | `480p` **$0.075/s** · `720p` **$0.145/s** · `1080p` **$0.359/s** · `4k` **$0.769/s** | Up to **50** multimodal references, start/end frames, native audio |

### Image Models (`POST /v1/images/generations`)

| Model | Supported Tiers & USD / image | Reference Limit & Surcharge | Highlights |
| --- | --- | --- | --- |
| `seedream-5.5` | `1k` **$0.0099** · `2k` **$0.0198** | Up to **8** (`+$0.006`/ref) | Commercial studio lighting & poster typography |
| `muse-image-2` | `1k` **$0.005** · `2k` **$0.007** | Up to **10** (`$0` surcharge) | High-volume textures, storyboards, and multi-ref edits |
| `gpt-image-2.6` | `1k` **$0.016** · `2k` **$0.019** · `4k` **$0.024** | Up to **16** (`$0` surcharge) | Native `background: "transparent"` PNG packshots |
| `nano-banana-3` | `1k` **$0.018** · `2k` **$0.022** · `4k` **$0.028** | Up to **14** (`$0` surcharge) | 14 aspect ratios including `1:8` and `8:1` banners |

## Setup & Import into n8n

1. Expose your ClipRelay API key to n8n (Docker or self-hosted shell):

   ```bash
   export CLIPRELAY_API_KEY="sk-your-cliprelay-key"
   export N8N_BLOCK_ENV_ACCESS_IN_NODE="false"
   n8n start
   ```

2. In the n8n editor, open **Workflows -> Add Workflow -> Import from File...** and select any JSON file under `workflows/`.
3. Replace the placeholder `https://example.com/...` reference URLs in the initial Code node with your own public HTTPS asset URLs (or connect a Webhook / Google Sheets / S3 trigger).

## Offline Validation

Run the zero-dependency Node.js validation script to verify workflow node graphs, connection targets, endpoint URLs, and pricing rules:

```bash
node validate_workflows.mjs
```

## License

MIT — see [LICENSE](./LICENSE).
