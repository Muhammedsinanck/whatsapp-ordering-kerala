/** Visual descriptions for regional Indian / Kerala / ethnic items so diffusion models render accurate photos. */
const REGIONAL_VISUAL_HINTS: Array<{ match: RegExp; visual: string }> = [
  {
    match: /\bunnak+a+y+a*\b/i,
    visual:
      'Malabar golden-fried spindle-shaped ripe plantain fritters (elongated banana rolls tapered smoothly at both ends like plump spindles), crispy warm golden-brown exterior stuffed with sweetened grated coconut, cardamom and cashews, neatly plated on an artisanal ceramic plate beside a small piece of green banana leaf',
  },
  {
    match: /\bpazham\s*pori|ethakka\s*appam\b/i,
    visual:
      'Kerala Pazham Pori (ripe banana fritters dipped in golden turmeric-sweet rice batter and crisp-fried to bright golden-yellow slices), stacked neatly on a warm ceramic plate',
  },
  {
    match: /\bachap+am\b/i,
    visual:
      'crispy flower-shaped Kerala Achappam (deep-fried golden rose cookies with delicate lacy geometric petals dusted lightly with sesame seeds), arranged in an artisanal brass bowl',
  },
  {
    match: /\bela\s*ada|ilayada\b/i,
    visual:
      'authentic Kerala Ela Ada steamed in folded fresh green banana leaf packets, one parcel opened to reveal soft rice flour dough filled with dark palm jaggery and grated coconut',
  },
  {
    match: /\bhalwa|kozhikodan\b/i,
    visual:
      'glossy square cubes of dark caramelized Kozhikodan black halwa studded with golden roasted cashew nuts on a ceramic platter',
  },
  {
    match: /\bkalathap+am\b/i,
    visual:
      'traditional Malabar Kalathappam (round porous steamed-and-seared rice jaggery cake with lacy golden edges, topped with fried shallots and toasted cashews, sliced into wedges)',
  },
  {
    match: /\bchatti\s*pathiri\b/i,
    visual:
      'layered Malabar Chatti Pathiri (rich golden baked savory crepe pie with spiced shredded chicken, caramelized onions, and beaten-egg golden top crust, cut into a neat triangular wedge)',
  },
  {
    match: /\belaneer|tender\s*coconut\b/i,
    visual:
      'chilled tender coconut cream cake / pudding dessert garnished with soft translucent coconut jelly cubes and pistachio slivers in an aesthetic pastel ceramic dish',
  },
  {
    match: /\bkasavu|kerala\s*saree\b/i,
    visual:
      'authentic handwoven off-white ivory cotton Kerala Kasavu saree neatly folded showing a gleaming pure gold zari border on warm wooden surface',
  },
  {
    match: /\bnettipattam\b/i,
    visual:
      'ornate traditional Kerala handcrafted golden Nettipattam elephant forehead ornament with intricate metallic embossed crescents and red silk tassels',
  },
];

/** Builds an accurate, studio-photography prompt for regional or complex product names. */
export async function buildEnhancedProductPhotoPrompt(params: {
  productName: string;
  category?: string;
  customPrompt?: string;
  geminiApiKey?: string;
}): Promise<{ prompt: string; enhancedBy: 'llm' | 'dictionary' | 'template' }> {
  const { productName, category, customPrompt, geminiApiKey } = params;
  if (customPrompt?.trim()) {
    return { prompt: customPrompt.trim(), enhancedBy: 'template' };
  }

  const regionalHint = REGIONAL_VISUAL_HINTS.find((entry) =>
    entry.match.test(`${productName} ${category || ''}`)
  );

  // Use Gemini Flash-Lite when available to translate unfamiliar regional dishes/crafts into exact visual details
  if (geminiApiKey) {
    try {
      const instruction = `You are a food & ecommerce studio art director. Convert the product name into ONE single concise 35-55 word photorealistic studio product photography prompt for an image generation model.
Rules:
- Describe exact physical shape, color, texture, ingredients/material, plating or packaging cleanly so the model does NOT guess or hallucinate.
- Especially for Indian/Kerala/Middle-Eastern foods or handmade crafts (e.g. Unnakaya, Achappam, Puttu, Halwa, Kasavu), describe the real appearance explicitly.
- Square 1:1 composition, clean warm natural daylight, soft minimal background, no text overlays, no watermarks, no hands.
Output ONLY the plain prompt sentence.`;

      const userMsg = `Product: "${productName}"${category ? `, Category: "${category}"` : ''}${
        regionalHint ? `\nReference details: ${regionalHint.visual}` : ''
      }`;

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
            generationConfig: { temperature: 0.2, maxOutputTokens: 140 },
          }),
        }
      );

      if (res.ok) {
        const data = await res.json();
        const expanded = data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
        if (expanded && expanded.length > 20) {
          return { prompt: expanded.slice(0, 480), enhancedBy: 'llm' };
        }
      }
    } catch {
      // Fall back gracefully to dictionary or standard template
    }
  }

  if (regionalHint) {
    return {
      prompt: `Clean appetizing studio product photograph of ${regionalHint.visual}, soft natural daylight, warm artisanal aesthetic background, crisp sharp focus, square composition, no text`,
      enhancedBy: 'dictionary',
    };
  }

  return {
    prompt: `Clean appetizing studio product photograph of homemade ${productName}${
      category ? ` (${category})` : ''
    }, artisanal warm natural lighting, clean minimal background, sharp focus, square composition, no text`,
    enhancedBy: 'template',
  };
}
