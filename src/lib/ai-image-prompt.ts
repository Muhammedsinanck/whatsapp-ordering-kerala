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
    match: /\bkasavu|kerala\s*saree\b/i,
    visual:
      'authentic handwoven off-white ivory cotton Kerala Kasavu saree neatly folded showing a gleaming pure gold zari border on a warm teak wood boutique surface, crisp natural cotton weave visible'
  },
  {
    match: /\b(?:saree|sari)\b/i,
    visual:
      'luxuriously folded Indian handloom saree displaying intricate woven border patterns and drape texture arranged neatly on a warm neutral linen boutique display table, crisp natural thread detail, NO raw cotton bolls or floating spheres'
  },
  {
    match: /\b(?:kurti|kurta|dupatta|dress|apparel|shirt|blouse)\b/i,
    visual:
      'neatly folded or softly draped Indian boutique cotton garment showing tailored embroidery and natural handloom weave on a warm light wood counter, minimalist studio fashion still life'
  },
  {
    match: /\b(?:handloom|cotton\s+fabric|fabric|material|textile|cloth|loom|mundu)\b/i,
    visual:
      'rolled and neatly folded bolts of richly textured Indian handloom woven cotton fabric stacked gracefully on an artisanal wooden boutique counter, crisp warp-and-weft thread detail, soft boutique daylight, NOT raw cotton balls'
  },
  {
    match: /\bnettipattam\b/i,
    visual:
      'ornate traditional Kerala handcrafted golden Nettipattam elephant forehead ornament with intricate metallic embossed crescents and red silk tassels'
  }
];

/** Builds a high-clarity commercial studio photography prompt calibrated for diffusion models. */
export async function buildEnhancedProductPhotoPrompt(params: {
  productName: string;
  storeName?: string;
  category?: string;
  description?: string;
  customPrompt?: string;
  geminiApiKey?: string;
}): Promise<{ prompt: string; enhancedBy: 'llm' | 'dictionary' | 'template' }> {
  const { productName, storeName, category, description, customPrompt, geminiApiKey } = params;
  if (customPrompt?.trim()) {
    return { prompt: customPrompt.trim(), enhancedBy: 'template' };
  }

  const contextBlob = `${productName} ${category || ''} ${storeName || ''} ${description || ''}`;
  const regionalHint = REGIONAL_VISUAL_HINTS.find((entry) => entry.match.test(contextBlob));

  if (geminiApiKey) {
    try {
      const instruction = `You are a commercial ecommerce product photography art director. Convert the product into ONE vivid, ultra-realistic 40-60 word studio photograph prompt for a Flux image generator.
Rules:
- Describe ONLY the concrete finished physical product (exact shape, weave/surface texture, packaging/plating, colors, materials) resting on a clean warm studio backdrop (linen, marble, teak wood, ceramic).
- CRITICAL: If it is a fabric, saree, handloom, apparel, cake, spice, soap, or jewelry item, describe the actual woven garment/baked cake/packaged jar — NEVER literal raw agricultural balls, abstract blobs, origami flowers, or clip-art.
- Photographed on 50mm f/2.8 lens, soft natural daylight, crisp focus, high resolution commercial product catalog photo, square 1:1 framing, no text, no labels with random words, no watermarks, no hands.
Output ONLY the single prompt paragraph.`;

      const userMsg = [
        `Product: "${productName}"`,
        storeName ? `Store: "${storeName}"` : '',
        category ? `Category: "${category}"` : '',
        description ? `Notes: "${description.slice(0, 140)}"` : '',
        regionalHint ? `Visual reference: ${regionalHint.visual}` : ''
      ]
        .filter(Boolean)
        .join('\n');

      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-flash-lite-latest:generateContent?key=${encodeURIComponent(
          geminiApiKey
        )}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: instruction }] },
            contents: [{ role: 'user', parts: [{ text: userMsg }] }],
            generationConfig: { temperature: 0.25, maxOutputTokens: 160 }
          })
        }
      );

      if (res.ok) {
        const data = await res.json();
        const expanded = data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
        if (expanded && expanded.length > 25) {
          return { prompt: expanded.replace(/\s+/g, ' ').slice(0, 520), enhancedBy: 'llm' };
        }
      }
    } catch {
      // Fall back cleanly to dictionary or curated commercial template
    }
  }

  if (regionalHint) {
    return {
      prompt: `Commercial ecommerce studio product photograph of ${regionalHint.visual}, soft warm natural window daylight, shallow depth of field, crisp sharp focus on tactile details, 50mm lens, clean minimal composition, no text, no watermark`,
      enhancedBy: 'dictionary'
    };
  }

  return {
    prompt: `Commercial ecommerce studio product photograph of authentic artisanal ${productName}${
      storeName ? ` crafted by ${storeName}` : ''
    }${category ? ` (${category})` : ''}, neatly presented on a warm neutral wood or ceramic studio table, soft natural daylight, crisp tactile details, 50mm lens, high clarity, no text, no watermark`,
    enhancedBy: 'template'
  };
}
