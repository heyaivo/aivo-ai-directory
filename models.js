/* =====================================================================
   SITE SETTINGS: change these
   ===================================================================== */
window.SITE = {
  name: 'aivo',                 // logo text at the top left
  handle: 'heyaivo',            // your X username, without @
  displayName: 'heyaivo',       // name shown on the follow card
  avatar: 'avatar.jpg',         // put your profile photo next to index.html with this name
  url: '',                      // after deploying, your site address, e.g. 'https://heyaivo.vercel.app'
                                // then every model gets a clean link: https://heyaivo.vercel.app/dolphin-3-8b
  checked: '2026-12-16',        // the day you last checked the links (YYYY-MM-DD)
  gate: true,                   // true = "follow on X to unlock" popup, false = no popup
  gateDelay: 2,                 // seconds before the popup appears

  // the typing terminal at the top: [command, comment]
  terminal: [
    ['ollama run dolphin3', 'offline · 4.9 GB download'],
    ['open lite.koboldai.net', 'no account, no key'],
    ['ollama run hermes3:8b', 'fits an 8 GB card'],
    ['export OPENROUTER_API_KEY=...', '50 free requests a day'],
    ['curl openrouter.ai/api/v1/chat/completions', '']
  ]
};

/* =====================================================================
   MODELS: one block per model. To add one, copy a whole { ... } block,
   paste it where you want it in the list, and change the values.

   slug     the link name: yoursite.vercel.app/<slug>  (lowercase, dashes, unique)
   kind     'api' = Free API · 'chat' = Free chat · 'pc' = On my PC
            'img' = Images · 'paid' = Cheap API
   name     title shown everywhere
   isNew    true shows a NEW badge
   pick     a short label puts it in the shortlist (leave it out otherwise)
   down     true marks the link as down right now
   summary  one or two lines for the list
   what     the longer "What it is" text on its own page
   id       the thing people copy: model ID, command or address
   idLabel  small word in front of it (id, run, hf, url, key...)
   limit / sub   the free limit, e.g. '50 req/day' / 'free on OpenRouter'
   route, context, size   facts on its own page (leave out what you don't know)
   gpu      GB of graphics memory it needs (0 = runs in the cloud)
   hosts    where to get it; the FIRST one is the main button
            tag: 'Free API' · 'Free chat' · 'Local' · 'Paid' · 'Free'
            url = Source link, key = "Get a key" link, note, id
   setup    copy-paste code shown on its own page
   ===================================================================== */
window.MODELS = [
  {
    slug: 'venice-uncensored-free-api',
    kind: 'api',
    name: 'Venice Uncensored 24B',
    pick: 'Free API key',
    summary: "Venice's uncensored Dolphin Mistral 24B, free through OpenRouter. One key, OpenAI-style requests.",
    what: 'A Mistral Small 24B fine-tune by Cognitive Computations, made with Venice to follow your system prompt instead of refusing. OpenRouter serves a free copy that shares the usual free-model limits.',
    id: 'cognitivecomputations/dolphin-mistral-24b-venice-edition:free',
    limit: '50 req/day', sub: 'free on OpenRouter',
    route: 'OpenRouter API', gpu: 0,
    hosts: [
      { name: 'OpenRouter', tag: 'Free API', url: 'https://openrouter.ai/cognitivecomputations/dolphin-mistral-24b-venice-edition:free', key: 'https://openrouter.ai/settings/keys',
        note: 'Free models allow 20 requests a minute and 50 a day. Buying $10 of credits once raises that to 1,000 a day.',
        id: 'cognitivecomputations/dolphin-mistral-24b-venice-edition:free' },
      { name: 'Venice', tag: 'Free chat', url: 'https://venice.ai/chat', note: "The same model in Venice's own browser chat." },
      { name: 'Hugging Face', tag: 'Local', url: 'https://huggingface.co/cognitivecomputations/Dolphin-Mistral-24B-Venice-Edition', note: 'Open weights, if you would rather run it yourself.' }
    ],
    setup: `curl https://openrouter.ai/api/v1/chat/completions \\
  -H "Authorization: Bearer $OPENROUTER_API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{"model":"cognitivecomputations/dolphin-mistral-24b-venice-edition:free",
       "messages":[{"role":"user","content":"Hello"}]}'`
  },
  {
    slug: 'ai-horde-api',
    kind: 'api',
    name: 'AI Horde (text)',
    summary: 'A volunteer GPU network serving dozens of community models, many of them uncensored. The anonymous key works with no sign-up.',
    what: 'People donate spare GPU time; you queue a prompt and one of their machines answers. The anonymous key 0000000000 works straight away at the lowest priority. A free account earns kudos that move you up the queue.',
    id: '0000000000', idLabel: 'key',
    limit: 'Free', sub: 'queue speed varies',
    route: 'Volunteer GPUs', gpu: 0,
    hosts: [
      { name: 'AI Horde', tag: 'Free API', url: 'https://aihorde.net', key: 'https://aihorde.net/register', note: 'Register for a personal key and priority. The model list changes with whoever is online.' },
      { name: 'KoboldAI Lite', tag: 'Free chat', url: 'https://lite.koboldai.net', note: 'A ready-made chat window on top of the Horde.' }
    ],
    setup: `# 1. Send a prompt with the anonymous key
curl -X POST https://aihorde.net/api/v2/generate/text/async \\
  -H "apikey: 0000000000" -H "Content-Type: application/json" \\
  -d '{"prompt":"Write a haiku about rain","params":{"max_length":80}}'

# 2. Check the result with the id it returns
curl https://aihorde.net/api/v2/generate/text/status/<id>`
  },
  {
    slug: 'venice-chat',
    kind: 'chat',
    name: 'Venice',
    pick: 'Chat this second',
    summary: 'Browser chat that defaults to the Venice Uncensored model. Free plan with a daily prompt cap.',
    what: 'A privacy-focused chat app: conversations are kept in your own browser rather than in an account. The free plan has a daily limit; Pro raises it.',
    id: 'venice-uncensored', idLabel: 'model',
    limit: 'Daily cap', sub: 'free plan',
    route: 'Browser chat', gpu: 0,
    hosts: [
      { name: 'Venice', tag: 'Free chat', url: 'https://venice.ai/chat' },
      { name: 'Venice API', tag: 'Paid', url: 'https://docs.venice.ai', note: 'OpenAI-compatible API for the same models, billed per token.' }
    ]
  },
  {
    slug: 'koboldai-lite',
    kind: 'chat',
    name: 'KoboldAI Lite',
    pick: 'Zero setup',
    summary: 'No account, no key, no install. Pick a model the AI Horde volunteers are serving and start typing.',
    what: 'A single web page that talks to the AI Horde. Choose a model from the list, then chat, write stories or play a text adventure. Speed depends on how many volunteers are online.',
    id: 'lite.koboldai.net', idLabel: 'url',
    limit: 'Free', sub: 'no sign-up',
    route: 'Browser chat', gpu: 0,
    hosts: [
      { name: 'KoboldAI Lite', tag: 'Free chat', url: 'https://lite.koboldai.net' },
      { name: 'KoboldCpp', tag: 'Local', url: 'https://github.com/LostRuins/koboldcpp', note: 'The same interface as one program that runs GGUF models on your own PC.' }
    ]
  },
  {
    slug: 'perchance-ai-chat',
    kind: 'chat',
    name: 'Perchance AI Character Chat',
    summary: 'Free character chat with no login and loose filters. Built for stories and roleplay.',
    what: 'Make or pick a character and talk to it in the browser. No account needed; chats are saved in your browser.',
    id: 'perchance.org/ai-character-chat', idLabel: 'url',
    limit: 'Free', sub: 'no sign-up',
    route: 'Browser chat', gpu: 0,
    hosts: [
      { name: 'Perchance', tag: 'Free chat', url: 'https://perchance.org/ai-character-chat' }
    ]
  },
  {
    slug: 'abliterated-spaces',
    kind: 'chat',
    name: 'Abliterated models on Hugging Face Spaces',
    summary: 'Community demos of abliterated models on shared GPUs. Many open without logging in.',
    what: 'Spaces are small web apps anyone can publish on Hugging Face. Search for "abliterated" or "uncensored" and you get live chat demos of new models, often within days of release. Popular ones queue at busy times.',
    id: 'huggingface.co/spaces?search=abliterated', idLabel: 'url',
    limit: 'Free', sub: 'queues at peak',
    route: 'Browser demo', gpu: 0,
    hosts: [
      { name: 'Hugging Face', tag: 'Free chat', url: 'https://huggingface.co/spaces?search=abliterated' }
    ]
  },
  {
    slug: 'dolphin-3-8b',
    kind: 'pc',
    name: 'Dolphin 3.0 8B',
    pick: 'Runs on a laptop',
    summary: 'Dolphin on Llama 3.1 8B: it follows your system prompt instead of refusing. The easy first local model.',
    what: 'Cognitive Computations trained Dolphin as an assistant that you steer, not the model maker. One command downloads it and you are chatting offline; nothing you type leaves your machine.',
    id: 'ollama run dolphin3', idLabel: 'run',
    limit: 'Unlimited', sub: 'offline',
    route: 'Ollama', context: '128K', size: '4.9 GB', gpu: 8,
    hosts: [
      { name: 'Ollama', tag: 'Local', url: 'https://ollama.com/library/dolphin3', id: 'dolphin3' },
      { name: 'Hugging Face', tag: 'Local', url: 'https://huggingface.co/cognitivecomputations/Dolphin3.0-Llama3.1-8B', note: 'Original weights.' }
    ],
    setup: `# 1. Install Ollama: https://ollama.com/download
# 2. Download once (4.9 GB) and chat
ollama run dolphin3

# Optional: tell it who to be
/set system "You are a blunt, helpful assistant."`
  },
  {
    slug: 'hermes-3-8b',
    kind: 'pc',
    name: 'Hermes 3 8B',
    summary: "Nous Research's Llama 3.1 fine-tune. Neutral and steerable: it plays whatever role the system prompt sets.",
    what: 'Hermes models are trained to follow the system prompt closely and refuse less than the base Llama. Good at roleplay, tool calling and long conversations, and light enough for an 8 GB card.',
    id: 'ollama run hermes3:8b', idLabel: 'run',
    limit: 'Unlimited', sub: 'offline',
    route: 'Ollama', context: '128K', size: '4.7 GB', gpu: 8,
    hosts: [
      { name: 'Ollama', tag: 'Local', url: 'https://ollama.com/library/hermes3', id: 'hermes3:8b' },
      { name: 'OpenRouter', tag: 'Paid', url: 'https://openrouter.ai/nousresearch/hermes-3-llama-3.1-70b', note: 'The 70B version as an API, billed per token.', id: 'nousresearch/hermes-3-llama-3.1-70b' }
    ],
    setup: `ollama run hermes3:8b`
  },
  {
    slug: 'qwen3-8b-abliterated',
    kind: 'pc',
    name: 'Qwen3 8B Abliterated',
    summary: 'Qwen3 with its refusal direction removed. Thinks step by step and handles many languages.',
    what: "An abliterated build of Alibaba's Qwen3 8B by huihui-ai. It keeps Qwen3's thinking mode (add /no_think to a prompt to skip it) and answers in dozens of languages, Bengali included.",
    id: 'ollama run huihui_ai/qwen3-abliterated:8b', idLabel: 'run',
    limit: 'Unlimited', sub: 'offline',
    route: 'Ollama', size: '≈5 GB', gpu: 8,
    hosts: [
      { name: 'Ollama', tag: 'Local', url: 'https://ollama.com/huihui_ai/qwen3-abliterated' },
      { name: 'Hugging Face', tag: 'Local', url: 'https://huggingface.co/huihui-ai', note: 'huihui-ai publishes abliterated versions of most new open models.' }
    ],
    setup: `ollama run huihui_ai/qwen3-abliterated:8b`
  },
  {
    slug: 'deepseek-r1-14b-abliterated',
    kind: 'pc',
    name: 'DeepSeek-R1 14B Abliterated',
    summary: 'The R1 reasoning distill on Qwen 14B, abliterated. Writes out its thinking before it answers.',
    what: "DeepSeek distilled R1's reasoning into smaller Qwen and Llama models; this is the 14B one with refusals removed. Slower than a chat model because it thinks first, but better at maths, code and tricky questions.",
    id: 'ollama run huihui_ai/deepseek-r1-abliterated:14b', idLabel: 'run',
    limit: 'Unlimited', sub: 'offline',
    route: 'Ollama', size: '≈9 GB', gpu: 12,
    hosts: [
      { name: 'Ollama', tag: 'Local', url: 'https://ollama.com/huihui_ai/deepseek-r1-abliterated' }
    ],
    setup: `ollama run huihui_ai/deepseek-r1-abliterated:14b`
  },
  {
    slug: 'gemma-3-12b-abliterated',
    kind: 'pc',
    name: 'Gemma 3 12B Abliterated',
    summary: "Maxime Labonne's abliterated Gemma 3. Strong writing for its size.",
    what: "Google's Gemma 3 12B with refusals removed. A good pick for creative writing and long answers on a 12 GB card.",
    id: 'mlabonne/gemma-3-12b-it-abliterated', idLabel: 'hf',
    limit: 'Unlimited', sub: 'offline',
    route: 'LM Studio', size: '≈7 GB', gpu: 12,
    hosts: [
      { name: 'Hugging Face', tag: 'Local', url: 'https://huggingface.co/mlabonne/gemma-3-12b-it-abliterated' },
      { name: 'LM Studio', tag: 'Local', url: 'https://lmstudio.ai', note: 'Search the model name inside LM Studio and pick a Q4_K_M download.' }
    ],
    setup: `# In LM Studio: Discover, then search
gemma-3-12b-it-abliterated
# pick a Q4_K_M file (about 7 GB), then Load and chat`
  },
  {
    slug: 'neuraldaredevil-8b',
    kind: 'pc',
    name: 'NeuralDaredevil 8B Abliterated',
    summary: 'One of the first abliterated models, then fine-tuned to win back the quality it lost.',
    what: 'Built on Llama 3 8B: abliterated, then DPO-trained to recover its benchmark scores. Older than the others here but still a dependable small uncensored model.',
    id: 'mlabonne/NeuralDaredevil-8B-abliterated', idLabel: 'hf',
    limit: 'Unlimited', sub: 'offline',
    route: 'LM Studio', context: '8K', size: '≈5 GB', gpu: 8,
    hosts: [
      { name: 'Hugging Face', tag: 'Local', url: 'https://huggingface.co/mlabonne/NeuralDaredevil-8B-abliterated' }
    ],
    setup: `# In LM Studio: Discover, then search
NeuralDaredevil-8B-abliterated
# pick a Q4_K_M file, then Load and chat`
  },
  {
    slug: 'dolphin-mistral-24b-venice',
    kind: 'pc',
    name: 'Dolphin Mistral 24B Venice Edition',
    summary: 'The open weights behind Venice Uncensored. Run the same model at home on a 16 GB card.',
    what: 'Mistral Small 24B fine-tuned by Cognitive Computations together with Venice. Smarter than the 8B models while still fitting a single consumer GPU at Q4.',
    id: 'cognitivecomputations/Dolphin-Mistral-24B-Venice-Edition', idLabel: 'hf',
    limit: 'Unlimited', sub: 'offline',
    route: 'LM Studio', size: '≈14 GB', gpu: 16,
    hosts: [
      { name: 'Hugging Face', tag: 'Local', url: 'https://huggingface.co/cognitivecomputations/Dolphin-Mistral-24B-Venice-Edition' },
      { name: 'OpenRouter', tag: 'Free API', url: 'https://openrouter.ai/cognitivecomputations/dolphin-mistral-24b-venice-edition:free', note: 'No GPU? The same model is free through the API.' }
    ],
    setup: `# In LM Studio: Discover, then search
Dolphin-Mistral-24B-Venice-Edition
# pick a Q4_K_M GGUF (about 14 GB), then Load and chat`
  },
  {
    slug: 'llama-3-3-70b-abliterated',
    kind: 'pc',
    name: 'Llama 3.3 70B Abliterated',
    summary: 'A 70B model with refusals removed. The biggest jump in quality here, if you have the hardware.',
    what: "Meta's Llama 3.3 70B, abliterated by huihui-ai. Needs about 43 GB at Q4: two 24 GB cards, or a Mac with 64 GB of unified memory.",
    id: 'ollama run huihui_ai/llama3.3-abliterated', idLabel: 'run',
    limit: 'Unlimited', sub: 'offline',
    route: 'Ollama', size: '≈43 GB', gpu: 48,
    hosts: [
      { name: 'Ollama', tag: 'Local', url: 'https://ollama.com/huihui_ai/llama3.3-abliterated' }
    ],
    setup: `ollama run huihui_ai/llama3.3-abliterated`
  },
  {
    slug: 'comfyui',
    kind: 'img',
    name: 'ComfyUI',
    summary: 'Node-based image and video generation on your own GPU. Steep first hour, no limits after.',
    what: 'Build pipelines by wiring nodes together, or drag in a workflow someone shared. Runs SDXL, Flux, Chroma and video models, with no filter beyond the model itself.',
    id: 'github.com/comfyanonymous/ComfyUI', idLabel: 'repo',
    limit: 'Unlimited', sub: 'your GPU',
    route: 'Desktop app', gpu: 8,
    hosts: [
      { name: 'ComfyUI', tag: 'Local', url: 'https://www.comfy.org', note: 'Desktop installer for Windows and Mac.' },
      { name: 'GitHub', tag: 'Local', url: 'https://github.com/comfyanonymous/ComfyUI' }
    ],
    setup: `git clone https://github.com/comfyanonymous/ComfyUI
cd ComfyUI
pip install -r requirements.txt
python main.py
# then open http://127.0.0.1:8188`
  },
  {
    slug: 'forge',
    kind: 'img',
    name: 'Stable Diffusion WebUI Forge',
    summary: 'The classic Automatic1111-style interface, faster and lighter on memory. Runs SDXL and Flux.',
    what: 'A fork of the most popular Stable Diffusion interface, reworked to use less VRAM. Familiar tabs and sliders, plus support for newer models.',
    id: 'github.com/lllyasviel/stable-diffusion-webui-forge', idLabel: 'repo',
    limit: 'Unlimited', sub: 'your GPU',
    route: 'Web UI', gpu: 8,
    hosts: [
      { name: 'GitHub', tag: 'Local', url: 'https://github.com/lllyasviel/stable-diffusion-webui-forge', note: 'Windows users: grab the one-click package from the README.' }
    ],
    setup: `git clone https://github.com/lllyasviel/stable-diffusion-webui-forge
cd stable-diffusion-webui-forge
./webui.sh          # Windows: webui-user.bat`
  },
  {
    slug: 'fooocus',
    kind: 'img',
    name: 'Fooocus',
    summary: 'Type a prompt, get a good SDXL picture. The fewest settings of any local tool.',
    what: 'Fooocus hides the knobs and picks sensible defaults, so it is the gentlest start for local images. It is in long-term support now: stable, but no new features.',
    id: 'github.com/lllyasviel/Fooocus', idLabel: 'repo',
    limit: 'Unlimited', sub: 'your GPU',
    route: 'Web UI', gpu: 8,
    hosts: [
      { name: 'GitHub', tag: 'Local', url: 'https://github.com/lllyasviel/Fooocus', note: 'Windows: download the package from the README and run run.bat.' }
    ],
    setup: `git clone https://github.com/lllyasviel/Fooocus
cd Fooocus
pip install -r requirements_versions.txt
python entry_with_update.py`
  },
  {
    slug: 'chroma',
    kind: 'img',
    name: 'Chroma',
    summary: 'An open Flux-based image model trained without content filters. Apache 2.0 licence.',
    what: 'An 8.9B-parameter model built on FLUX.1 [schnell] and retrained by the community on a large, unfiltered dataset. Handles any style, follows long prompts well, and runs in ComfyUI.',
    id: 'lodestones/Chroma', idLabel: 'hf',
    limit: 'Unlimited', sub: 'your GPU',
    route: 'ComfyUI', gpu: 12,
    hosts: [
      { name: 'Hugging Face', tag: 'Local', url: 'https://huggingface.co/lodestones/Chroma' }
    ]
  },
  {
    slug: 'flux-1-schnell',
    kind: 'img',
    name: 'FLUX.1 [schnell]',
    summary: "Black Forest Labs' fast open image model: good pictures in 1 to 4 steps, Apache 2.0.",
    what: 'The distilled, permissively licensed member of the FLUX.1 family, with excellent prompt following and text in images. It was trained on filtered data, so it is open but not uncensored; community fine-tunes like Chroma fill that gap.',
    id: 'black-forest-labs/FLUX.1-schnell', idLabel: 'hf',
    limit: 'Unlimited', sub: 'your GPU',
    route: 'ComfyUI', gpu: 12,
    hosts: [
      { name: 'Hugging Face', tag: 'Local', url: 'https://huggingface.co/black-forest-labs/FLUX.1-schnell' }
    ]
  },
  {
    slug: 'sdxl-checkpoints',
    kind: 'img',
    name: 'SDXL community checkpoints',
    summary: 'The base thousands of community models are built on. Pick a checkpoint and load it in any tool above.',
    what: "Stability AI's SDXL 1.0 is open and light enough for an 8 GB card. Its real strength is the ecosystem: fine-tuned checkpoints and LoRAs for every style, most of them on Civitai.",
    id: 'stabilityai/stable-diffusion-xl-base-1.0', idLabel: 'hf',
    limit: 'Unlimited', sub: 'your GPU',
    route: 'Forge or ComfyUI', size: '6.9 GB', gpu: 8,
    hosts: [
      { name: 'Hugging Face', tag: 'Local', url: 'https://huggingface.co/stabilityai/stable-diffusion-xl-base-1.0' },
      { name: 'Civitai', tag: 'Free', url: 'https://civitai.com', note: 'Community checkpoints and LoRAs.' }
    ]
  },
  {
    slug: 'civitai',
    kind: 'img',
    name: 'Civitai',
    summary: 'The biggest hub of community image models and LoRAs. Adult models stay hidden until an 18+ account turns them on.',
    what: 'Browse by style, download checkpoints and LoRAs for SDXL, Flux and others, and copy the exact settings from example images. Some downloads need a free account.',
    id: 'civitai.com', idLabel: 'url',
    limit: 'Free downloads', sub: 'account for some',
    route: 'Model hub', gpu: 0,
    hosts: [
      { name: 'Civitai', tag: 'Free', url: 'https://civitai.com' }
    ]
  },
  {
    slug: 'artbot-ai-horde',
    kind: 'img',
    name: 'ArtBot (AI Horde)',
    summary: 'Make images in the browser on volunteer GPUs. No account, many community models.',
    what: "A friendly front end for the AI Horde's image side. Pick a model, type a prompt, wait in the queue. A free Horde key gets you faster turns.",
    id: 'tinybots.net/artbot', idLabel: 'url',
    limit: 'Free', sub: 'no sign-up',
    route: 'Browser', gpu: 0,
    hosts: [
      { name: 'ArtBot', tag: 'Free', url: 'https://tinybots.net/artbot' },
      { name: 'AI Horde', tag: 'Free API', url: 'https://aihorde.net' }
    ]
  },
  {
    slug: 'draw-things',
    kind: 'img',
    name: 'Draw Things',
    summary: 'Local image generation on iPhone, iPad and Mac. Free, offline, no account.',
    what: 'Runs SDXL, Flux and other open models on Apple chips. Download a model inside the app and generate without a connection.',
    id: 'drawthings.ai', idLabel: 'url',
    limit: 'Unlimited', sub: 'on device',
    route: 'App Store', gpu: 0,
    hosts: [
      { name: 'Draw Things', tag: 'Local', url: 'https://drawthings.ai' }
    ]
  },
  {
    slug: 'featherless',
    kind: 'paid',
    name: 'Featherless',
    summary: 'A flat monthly price for thousands of Hugging Face models, abliterated ones included. No per-token bill.',
    what: 'Serverless hosting of open models straight from Hugging Face, through an OpenAI-compatible API. Plans are priced by model size and how many requests run at once, not by tokens.',
    id: 'https://api.featherless.ai/v1', idLabel: 'base',
    limit: 'Flat monthly', sub: 'no token bill',
    route: 'OpenAI-compatible API', gpu: 0,
    hosts: [
      { name: 'Featherless', tag: 'Paid', url: 'https://featherless.ai' }
    ]
  },
  {
    slug: 'venice-api',
    kind: 'paid',
    name: 'Venice API',
    summary: 'OpenAI-compatible API for venice-uncensored and other open models, billed per token.',
    what: "The API behind Venice's chat. Point any OpenAI client at Venice's base URL and use venice-uncensored as the model name.",
    id: 'venice-uncensored', idLabel: 'model',
    limit: 'Pay per token', sub: 'see pricing',
    route: 'OpenAI-compatible API', gpu: 0,
    hosts: [
      { name: 'Venice', tag: 'Paid', url: 'https://docs.venice.ai' }
    ],
    setup: `curl https://api.venice.ai/api/v1/chat/completions \\
  -H "Authorization: Bearer $VENICE_API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{"model":"venice-uncensored","messages":[{"role":"user","content":"Hello"}]}'`
  },
  {
    slug: 'hermes-3-70b-api',
    kind: 'paid',
    name: 'Hermes 3 70B (OpenRouter)',
    summary: 'The big Hermes, pay as you go through OpenRouter. The same key as the free models.',
    what: "Nous Research's steerable 70B fine-tune of Llama 3.1. No subscription: top up credits and call it like any other OpenRouter model.",
    id: 'nousresearch/hermes-3-llama-3.1-70b',
    limit: 'Low cost', sub: 'per million tokens',
    route: 'OpenRouter API', gpu: 0,
    hosts: [
      { name: 'OpenRouter', tag: 'Paid', url: 'https://openrouter.ai/nousresearch/hermes-3-llama-3.1-70b', key: 'https://openrouter.ai/settings/keys' }
    ]
  }
];

/* =====================================================================
   GLOSSARY: [word, meaning]
   ===================================================================== */
window.GLOSSARY = [
  ['Abliterated', 'Refusals live along one direction inside a model. Abliteration measures that direction and removes it from the weights. No retraining: the model mostly stops saying no and keeps its skills, sometimes losing a little quality.'],
  ['Uncensored fine-tune', "A model retrained on data with the refusals filtered out, like Dolphin. It follows your system prompt instead of the model maker's rules."],
  ['Heretic', 'An open-source tool that runs abliteration automatically and tunes it to keep the model as smart as possible. It is why abliterated versions of new models appear within days.'],
  ['8B · 24B · 70B', 'Billions of parameters. Rough rule at Q4: multiply by 0.6 to get the GB of memory you need, so an 8B model wants about 5 GB.'],
  ['MoE · 30B-A3B', 'Mixture of experts. "30B-A3B" stores 30B parameters but uses only about 3B for each word, so it runs at small-model speed with big-model knowledge.'],
  ['GGUF · Q4_K_M · Q8_0', 'GGUF is the file format Ollama, LM Studio and llama.cpp load. The Q number is bits per weight: Q4_K_M is the usual sweet spot, Q8_0 is near-lossless and twice the size.'],
  [':free', 'On OpenRouter, a model ID ending in :free costs nothing. All free models share one daily request limit per account.'],
  ['Context', 'How much text the model can hold at once, counted in tokens. 128K tokens is roughly a 300-page book.'],
  ['Checkpoint · LoRA', 'For images: a checkpoint is a whole model; a LoRA is a small add-on file that teaches it one style, character or idea.']
];
