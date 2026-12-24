import {
  getModelQuotaCooldown,
  getQuotaCooldown,
  isQuotaExhaustedError,
  markModelQuotaExhausted,
  parseRetryAfterSeconds
} from '@/lib/ai-quota';

export const IMAGE_PROMPT_ENHANCER_MODEL = 'gemini-3.5-flash-lite';

/** Visual descriptions for regional Indian / Kerala / ecommerce items so diffusion models render crisp, accurate studio photos. */
const REGIONAL_VISUAL_HINTS: Array<{ match: RegExp; visual: string }> = [
  {
    match: /\bunnak+a+y+a*\b/i,
    visual:
      'Malabar golden-fried spindle-shaped ripe plantain fritters (elongated banana rolls tapered smoothly at both ends like plump spindles), crispy warm golden-brown exterior stuffed with sweetened grated coconut, cardamom and cashews, neatly plated on an artisanal ceramic plate beside a fresh green banana leaf'
  },
  {
    match: /\bpazham\s*pori|ethakka\s*appam\b/i,
    visual:
      'Kerala Pazham Pori (ripe banana fritters dipped in golden turmeric-sweet rice batter and crisp-fried to bright golden-yellow slices), stacked neatly on a warm ceramic plate'
  },
  {
    match: /\bachap+am\b/i,
    visual:
      'crispy flower-shaped Kerala Achappam (deep-fried golden rose cookies with delicate lacy geometric petals dusted lightly with sesame seeds), arranged in an artisanal brass bowl'
  },
  {
    match: /\bela\s*ada|ilayada\b/i,
    visual:
      'authentic Kerala Ela Ada steamed in folded fresh green banana leaf packets, one parcel opened to reveal soft rice flour dough filled with dark palm jaggery and grated coconut'
  },
  {
    match: /\bhalwa|kozhikodan\b/i,
    visual:
      'glossy square cubes of dark caramelized Kozhikodan black halwa studded with golden roasted cashew nuts on a ceramic platter'
  },
  {
    match: /\bkalathap+am\b/i,
    visual:
      'traditional Malabar Kalathappam (round porous steamed-and-seared rice jaggery cake with lacy golden edges, topped with fried shallots and toasted cashews, sliced into wedges)'
  },
  {
    match: /\bchatti\s*pathiri\b/i,
    visual:
      'layered Malabar Chatti Pathiri (rich golden baked savory crepe pie with spiced shredded chicken, caramelized onions, and beaten-egg golden top crust, cut into a neat triangular wedge)'
  },
  {
    match: /\belaneer|tender\s*coconut\b/i,
    visual:
      'chilled tender coconut cream dessert garnished with soft translucent coconut jelly cubes and pistachio slivers in an aesthetic ceramic dish'
  },
  {
    match: /\bbiryani|biriyani|mandi|kuzhimanthi\b/i,
    visual:
      'steaming aromatic South Indian Malabar biryani with fluffy saffron-kissed jeerakasala rice, tender spiced roasted pieces, caramelized golden shallots, cashews, and fresh mint leaves served in a gleaming handcrafted brass handi on a bright linen table'
  },
  {
    match: /\bpizza\b/i,
    visual:
      'freshly wood-fired artisan pizza with blistered golden crust, melted mozzarella cheese, vibrant heirloom tomato sauce, and crisp fresh basil leaves on a clean pale oak paddle under bright natural cafe daylight'
  },
  {
    match: /\b(?:banana\s*chips|chips|mixture|murukku|snack)\b/i,
    visual:
      'crisp golden-yellow Kerala Nendran banana chips thinly sliced and gleaming lightly with pure coconut oil, piled neatly in an artisanal ceramic bowl beside a fresh curry leaf on a bright warm tabletop'
  },
  {
    match: /\b(?:kanchipuram|kanjeevaram|banarasi|silk\s*saree|silk\s*sari)\b/i,
    visual:
      'authentic luxury handwoven Kanchipuram pure mulberry silk saree in rich jewel tones neatly folded and softly pleated to showcase an intricate shimmering pure gold zari temple border and woven pallu, displayed cleanly on a bright warm ivory linen boutique table with crisp silk thread sheen'
  },
  {
    match: /\bkasavu|kerala\s*saree\b/i,
    visual:
      'authentic handwoven off-white ivory cotton Kerala Kasavu saree neatly folded showing a gleaming pure gold zari border on a bright warm teak wood boutique surface, crisp natural cotton weave visible'
  },
  {
    match: /\b(?:saree|sari)\b/i,
    visual:
      'luxuriously folded Indian handloom silk and cotton saree displaying intricate woven zari border patterns and graceful pleat drape arranged neatly on a bright warm neutral linen boutique display table, crisp natural thread detail'
  },
  {
    match: /\b(?:kurti|kurta|dupatta|dress|apparel|shirt|blouse)\b/i,
    visual:
      'neatly folded and softly draped Indian boutique cotton garment showing fine tailored embroidery and crisp natural handloom weave on a bright warm light teak wood boutique counter'
  },
  {
    match: /\b(?:handloom|cotton\s+fabric|fabric|material|textile|cloth|loom|mundu)\b/i,
    visual:
      'neatly folded stacks and rolled bolts of richly textured Indian handloom woven cotton cloth in warm indigo, cream, and earthy stripes arranged on an artisanal light teak wood boutique counter, crisp warp-and-weft textile weave, bright boutique daylight'
  },
  {
    match: /\bnettipattam\b/i,
    visual:
      'ornate traditional Kerala handcrafted golden Nettipattam elephant forehead ornament with intricate metallic embossed crescents and red silk tassels on a bright cream linen surface'
  },
  {
    match: /\b(?:jewel|earring|jhumka|necklace|bangle|bracelet|ring|anklet)\b/i,
    visual:
      'handcrafted Indian boutique gold-toned statement jewellery piece resting elegantly on a sunlit pale travertine stone pedestal, crisp metallic luster and fine filigree craftsmanship in sharp macro focus'
  },
  {
    match: /\b(?:chocolate\s*cake|truffle\s*cake|cake|brownie|pastry|cupcake|cookie)\b/i,
    visual:
      'gourmet freshly baked artisan dessert with rich glossy chocolate ganache and fine tender crumb texture plated on a bright matte ceramic dessert plate on a sunlit pale cafe counter'
  },
  {
    match: /\b(?:coffee|tea|honey|ghee|coconut\s*oil)\b/i,
    visual:
      'artisanal clear glass jar or minimalist kraft pouch of pure small-batch Indian pantry craft product resting cleanly on bright pale travertine stone beside natural botanical garnishes under crisp morning studio light'
  },
  {
    match: /\b(?:pickle|achar|masala|spice)\b/i,
    visual:
      'artisanal clear glass jar of traditional homemade Indian spice blend or oil-rich mango pickle with gleaming ceramic spoon beside fresh whole spices on a bright warm stone surface'
  },
  {
    match: /\b(?:soap|serum|skincare|aloe|oil|mask)\b/i,
    visual:
      'minimalist apothecary amber glass dropper bottle or hand-cut natural botanical soap bar resting on bright travertine stone beside a fresh green leaf under crisp morning window light'
  }
];

export const DEFAULT_NEGATIVE_PROMPT =
  'dark muddy shadows, underexposed, raw cotton bolls, fluffy cotton fibers, abstract blobs, blurry, out of focus, low resolution, pixelated, jpeg artifacts, distorted geometry, watermark, signature, text overlay, price tag, logo, human hands, cluttered background, cartoon, 3d render, illustration';

function stripNegativePhrasing(text: string): string {
  return text
    .replace(/\b(?:no|not|never|without)\s+(?:raw\s+cotton[^,.;]*|floating[^,.;]*|abstract[^,.;]*|text[^,.;]*|labels?[^,.;]*|watermarks?[^,.;]*|hands?[^,.;]*|blur[^,.;]*)/gi, '')
    .replace(/\s*,\s*,+/g, ',')
    .replace(/\s+/g, ' ')
    .replace(/[,\s]+$/g, '')
    .trim();
}

/** Builds a high-clarity commercial studio photography prompt calibrated for FLUX.2/FLUX.3, Gemini 3.1 Image, and Qwen-Image models. */
export async function buildEnhancedProductPhotoPrompt(params: {
  productName: string;
  storeName?: string;
  category?: string;
  description?: string;
  customPrompt?: string;
  geminiApiKey?: string;
}): Promise<{ prompt: string; negativePrompt: string; enhancedBy: 'llm' | 'dictionary' | 'template' }> {
  const { productName, storeName, category, description, customPrompt, geminiApiKey } = params;
  if (customPrompt?.trim()) {
    return {
      prompt: stripNegativePhrasing(customPrompt.trim()),
      negativePrompt: DEFAULT_NEGATIVE_PROMPT,
      enhancedBy: 'template'
    };
  }

  const contextBlob = `${productName} ${category || ''} ${storeName || ''} ${description || ''}`;
  const regionalHint = REGIONAL_VISUAL_HINTS.find((entry) => entry.match.test(contextBlob));

  // Efficiency: regional/vertical products already have richly calibrated DSLR prompts in REGIONAL_VISUAL_HINTS;
  // reserve LLM calls for novel/generic products so batch photo generation never burns assistant LLM quota.
  if (regionalHint) {
    return {
      prompt: `Commercial luxury ecommerce studio photograph of ${regionalHint.visual}, centered hero product filling the frame, bright airy natural window daylight, tack-sharp crisp focus on fine tactile textures, 50mm f/2.8 full-frame DSLR lens, clean bright minimalist editorial composition, square 1:1 framing`,
      negativePrompt: DEFAULT_NEGATIVE_PROMPT,
      enhancedBy: 'dictionary'
    };
  }

  if (
    geminiApiKey &&
    !getQuotaCooldown(geminiApiKey, 'llm').exhausted &&
    !getModelQuotaCooldown(geminiApiKey, 'llm', IMAGE_PROMPT_ENHANCER_MODEL).exhausted
  ) {
    try {
      const instruction = `You are a world-class commercial ecommerce product photography art director. Convert the product into ONE vivid, photorealistic 50-70 word DSLR studio photograph prompt for a modern FLUX / Gemini 3.1 Image generator.
Rules:
- Describe ONLY the concrete finished physical retail product centered as the hero subject filling ~70% of the frame (exact shape, woven silk/textile or surface texture, plating/packaging, true rich colors, fine materials) resting on a clean bright editorial surface (ivory linen, pale travertine, light warm teak wood, or matte ceramic).
- Describe ONLY positive visible objects in the scene. Never include negative words such as "no", "not", "never", or "without".
- For textiles, sarees, fabrics, or cotton materials, always describe neatly folded or gracefully pleated woven cloth/garment with crisp visible thread weave and intricate border detail.
- Require bright, clean, airy natural studio daylight (well-lit, high dynamic range, crisp commercial catalog clarity), 50mm f/2.8 DSLR lens, tack-sharp focus on hero texture, soft clean background bokeh, square 1:1 framing.
Output ONLY the single positive prompt paragraph.`;

      const userMsg = [
        `Product: "${productName}"`,
        storeName ? `Store: "${storeName}"` : '',
        category ? `Category: "${category}"` : '',
        description ? `Notes: "${description.slice(0, 140)}"` : ''
      ]
        .filter(Boolean)
        .join('\n');

      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${IMAGE_PROMPT_ENHANCER_MODEL}:generateContent?key=${encodeURIComponent(
          geminiApiKey
        )}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: AbortSignal.timeout(8_000),
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: instruction }] },
            contents: [{ role: 'user', parts: [{ text: userMsg }] }],
            generationConfig: {
              temperature: 0.2,
              maxOutputTokens: 240
            }
          })
        }
      );

      if (res.ok) {
        const data = await res.json();
        const parts = (data?.candidates?.[0]?.content?.parts || []) as Array<{
          text?: string;
          thought?: boolean;
        }>;
        const expanded = parts
          .filter((p) => !p.thought && typeof p.text === 'string')
          .map((p) => p.text)
          .join(' ')
          .trim();
        const cleaned = expanded ? stripNegativePhrasing(expanded) : '';
        const looksLikeRawFiberDrift =
          /\b(?:raw\s+(?:organic\s+)?cotton|cotton\s+boll|fluffy\s+mound)\b/i.test(cleaned) &&
          /\b(?:saree|sari|fabric|material|handloom|cloth|kurti|dress)\b/i.test(contextBlob);

        if (cleaned && cleaned.length > 25 && !looksLikeRawFiberDrift) {
          return {
            prompt: cleaned.slice(0, 560),
            negativePrompt: DEFAULT_NEGATIVE_PROMPT,
            enhancedBy: 'llm'
          };
        }
      } else {
        const errText = await res.text().catch(() => '');
        if (isQuotaExhaustedError(res.status, errText)) {
          markModelQuotaExhausted(geminiApiKey, 'llm', IMAGE_PROMPT_ENHANCER_MODEL, {
            retryAfterSeconds: parseRetryAfterSeconds(res.headers.get('retry-after'), errText),
            reason: errText.slice(0, 140)
          });
        }
      }
    } catch {
      // Fall back cleanly to curated commercial template
    }
  }

  return {
    prompt: `Commercial luxury ecommerce studio photograph of authentic artisanal ${productName}${
      storeName ? ` from ${storeName}` : ''
    }${category ? ` (${category})` : ''}, centered hero product neatly arranged on a bright pale travertine stone or light teak wood studio surface, bright airy natural studio daylight, crisp tactile fine details, 50mm f/2.8 full-frame DSLR lens, tack-sharp focus, square 1:1 framing`,
    negativePrompt: DEFAULT_NEGATIVE_PROMPT,
    enhancedBy: 'template'
  };
}
