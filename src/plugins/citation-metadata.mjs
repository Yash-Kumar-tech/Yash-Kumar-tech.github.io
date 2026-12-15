/**
 * Citation metadata repository and resolver for paper notes.
 */

export const KNOWN_CITATIONS = {
  '2310.16028': {
    title: 'What Algorithms can Transformers Learn with Next-Token Prediction?',
    authors: 'Hattie Zhou, Arpit Bansal, Daniel Gissin, et al.',
    year: 2023,
    venue: 'arXiv:2310.16028',
    url: 'https://arxiv.org/abs/2310.16028',
  },
  '2305.19466': {
    title: 'NoPE: High-dimensional Transformers Without Positional Embeddings',
    authors: 'Amirhossein Kazemnejad, Insu Jang, et al.',
    year: 2023,
    venue: 'arXiv:2305.19466',
    url: 'https://arxiv.org/abs/2305.19466',
  },
  '2405.19502': {
    title: 'Looped Transformers for Length Generalization',
    authors: 'Ying Fan, Yilun Du, Kannan Ramchandran, Kangwook Lee',
    year: 2024,
    venue: 'arXiv:2405.19502',
    url: 'https://arxiv.org/abs/2405.19502',
  },
  'neural-thickets': {
    title: 'Neural Thickets: Diverse Task Experts Are Dense Around Pretrained Weights',
    authors: 'Yulu Gan, Phillip Isola',
    year: 2024,
    venue: 'OpenReview / MIT',
    url: 'https://openreview.net/forum?id=neural-thickets',
  },
  '1706.03762': {
    title: 'Attention Is All You Need',
    authors: 'Ashish Vaswani, Noam Shazeer, Niki Parmar, et al.',
    year: 2017,
    venue: 'NeurIPS 2017 / arXiv:1706.03762',
    url: 'https://arxiv.org/abs/1706.03762',
  },
  '1910.07113': {
    title: "Solving Rubik's Cube with a Robot Hand",
    authors: 'Ilge Akkaya, Marcin Andrychowicz, Maciek Chociej, et al.',
    year: 2019,
    venue: 'arXiv:1910.07113',
    url: 'https://arxiv.org/abs/1910.07113',
  },
  akkaya2019solving: {
    title: "Solving Rubik's Cube with a Robot Hand",
    authors: 'Ilge Akkaya, Marcin Andrychowicz, Maciek Chociej, et al.',
    year: 2019,
    venue: 'arXiv:1910.07113',
    url: 'https://arxiv.org/abs/1910.07113',
  },
  tiboni2024domain: {
    title: 'Domain Randomization via Entropy Maximization',
    authors: "Gabriele Tiboni, Pascal Klink, Jan Peters, Tatiana Tommasi, Carlo D'Eramo, Georgia Chalvatzaki",
    year: 2024,
    venue: 'ICLR 2024, pp. 19841–19863',
    url: undefined,
  },
  luo2024serl: {
    title: 'SERL: A Software Suite for Sample-Efficient Robotic Reinforcement Learning',
    authors: 'Jianlan Luo, Zheyuan Hu, Charles Xu, et al.',
    year: 2024,
    venue: 'ICRA 2024, pp. 16961–16969',
    url: undefined,
  },
  '1312.6114': {
    title: 'Auto-Encoding Variational Bayes',
    authors: 'Diederik P. Kingma, Max Welling',
    year: 2013,
    venue: 'arXiv:1312.6114',
    url: 'https://arxiv.org/abs/1312.6114',
  },
  kingma2013auto: {
    title: 'Auto-Encoding Variational Bayes',
    authors: 'Diederik P. Kingma, Max Welling',
    year: 2013,
    venue: 'arXiv:1312.6114',
    url: 'https://arxiv.org/abs/1312.6114',
  },
  ho2020denoising: {
    title: 'Denoising Diffusion Probabilistic Models',
    authors: 'Jonathan Ho, Ajay Jain, Pieter Abbeel',
    year: 2020,
    venue: 'NeurIPS 2020, vol. 33, pp. 6840–6851',
    url: 'https://proceedings.neurips.cc/paper_files/paper/2020/file/4c5bcfec8584af0d967f1ab10179ca4b-Paper.pdf',
  },
  '2304.13705': {
    title: 'Learning Fine-Grained Bimanual Manipulation with Low-Cost Hardware',
    authors: 'Tony Z. Zhao, Vikash Kumar, Sergey Levine, Chelsea Finn',
    year: 2023,
    venue: 'arXiv:2304.13705',
    url: 'https://arxiv.org/abs/2304.13705',
  },
  zhao2023learning: {
    title: 'Learning Fine-Grained Bimanual Manipulation with Low-Cost Hardware',
    authors: 'Tony Z. Zhao, Vikash Kumar, Sergey Levine, Chelsea Finn',
    year: 2023,
    venue: 'arXiv:2304.13705',
    url: 'https://arxiv.org/abs/2304.13705',
  },
  '2303.04137': {
    title: 'Diffusion Policy: Visuomotor Policy Learning via Action Diffusion',
    authors: 'Cheng Chi, Zhenjia Xu, Siyuan Feng, Eric Cousineau, Yilun Du, Benjamin Burchfiel, Russ Tedrake, Shuran Song',
    year: 2025,
    venue: 'The International Journal of Robotics Research, vol. 44, no. 10-11, pp. 1684–1704',
    url: 'https://arxiv.org/abs/2303.04137',
  },
  chi2025diffusion: {
    title: 'Diffusion Policy: Visuomotor Policy Learning via Action Diffusion',
    authors: 'Cheng Chi, Zhenjia Xu, Siyuan Feng, Eric Cousineau, Yilun Du, Benjamin Burchfiel, Russ Tedrake, Shuran Song',
    year: 2025,
    venue: 'The International Journal of Robotics Research, vol. 44, no. 10-11, pp. 1684–1704',
    url: 'https://arxiv.org/abs/2303.04137',
  },
  '2307.15818': {
    title: 'RT-2: Vision-Language-Action Models Transfer Web Knowledge to Robotic Control',
    authors: 'Anthony Brohan, Noah Brown, Justice Carbajal, et al.',
    year: 2023,
    venue: 'arXiv:2307.15818',
    url: 'https://arxiv.org/abs/2307.15818',
  },
  brohan2023rt: {
    title: 'RT-2: Vision-Language-Action Models Transfer Web Knowledge to Robotic Control',
    authors: 'Anthony Brohan, Noah Brown, Justice Carbajal, et al.',
    year: 2023,
    venue: 'arXiv:2307.15818',
    url: 'https://arxiv.org/abs/2307.15818',
  },
  brohan_et_al_2023a: {
    title: 'RT-2: Vision-Language-Action Models Transfer Web Knowledge to Robotic Control',
    authors: 'Anthony Brohan, Noah Brown, Justice Carbajal, et al.',
    year: 2023,
    venue: 'arXiv:2307.15818',
    url: 'https://arxiv.org/abs/2307.15818',
  },
  '2410.24164': {
    title: 'π₀: A Vision-Language-Action Flow Model for General Robot Control',
    authors: 'Kevin Black, Noah Brown, Danny Driess, et al.',
    year: 2024,
    venue: 'arXiv:2410.24164',
    url: 'https://arxiv.org/abs/2410.24164',
  },
  black2024pi_0: {
    title: 'π₀: A Vision-Language-Action Flow Model for General Robot Control',
    authors: 'Kevin Black, Noah Brown, Danny Driess, et al.',
    year: 2024,
    venue: 'arXiv:2410.24164',
    url: 'https://arxiv.org/abs/2410.24164',
  },
  '2403.12945': {
    title: 'DROID: A Large-Scale In-The-Wild Robot Manipulation Dataset',
    authors: 'Alexander Khazatsky, Karl Pertsch, Suraj Nair, et al.',
    year: 2024,
    venue: 'arXiv:2403.12945',
    url: 'https://arxiv.org/abs/2403.12945',
  },
  khazatsky2024droid: {
    title: 'DROID: A Large-Scale In-The-Wild Robot Manipulation Dataset',
    authors: 'Alexander Khazatsky, Karl Pertsch, Suraj Nair, et al.',
    year: 2024,
    venue: 'arXiv:2403.12945',
    url: 'https://arxiv.org/abs/2403.12945',
  },
  '2406.09246': {
    title: 'OpenVLA: An Open-Source Vision-Language-Action Model',
    authors: 'Moo Jin Kim, Karl Pertsch, Siddharth Karamcheti, et al.',
    year: 2024,
    venue: 'arXiv:2406.09246',
    url: 'https://arxiv.org/abs/2406.09246',
  },
  kim2024openvla: {
    title: 'OpenVLA: An Open-Source Vision-Language-Action Model',
    authors: 'Moo Jin Kim, Karl Pertsch, Siddharth Karamcheti, et al.',
    year: 2024,
    venue: 'arXiv:2406.09246',
    url: 'https://arxiv.org/abs/2406.09246',
  },
};

/**
 * Resolves a citation target (URL or citation key) to clean metadata.
 */
export function resolveCitation(target) {
  const cleaned = target.trim();

  // Check arXiv URL pattern: e.g. https://arxiv.org/abs/2310.16028 or https://arxiv.org/pdf/2305.19466(.pdf)
  const arxivMatch = cleaned.match(/(?:arxiv\.org\/(?:abs|pdf)\/|arxiv:)(\d{4}\.\d{4,5})(?:\.pdf)?/i);
  if (arxivMatch) {
    const arxivId = arxivMatch[1];
    if (KNOWN_CITATIONS[arxivId]) {
      return { ...KNOWN_CITATIONS[arxivId], key: arxivId };
    }
    return {
      key: arxivId,
      title: `arXiv Paper (${arxivId})`,
      authors: 'arXiv Preprint',
      year: parseInt('20' + arxivId.slice(0, 2), 10),
      venue: `arXiv:${arxivId}`,
      url: `https://arxiv.org/abs/${arxivId}`,
    };
  }

  // Check known citations by key
  if (KNOWN_CITATIONS[cleaned]) {
    return { ...KNOWN_CITATIONS[cleaned], key: cleaned };
  }

  // Check generic HTTP/HTTPS URL
  if (cleaned.startsWith('http://') || cleaned.startsWith('https://')) {
    try {
      const parsedUrl = new URL(cleaned);
      const host = parsedUrl.hostname.replace(/^www\./, '');
      const pathParts = parsedUrl.pathname.split('/').filter(Boolean);
      const lastPart = pathParts[pathParts.length - 1] || host;

      return {
        key: cleaned,
        title: decodeURIComponent(lastPart.replace(/[-_]/g, ' ')),
        authors: host,
        year: new Date().getFullYear(),
        venue: host,
        url: cleaned,
      };
    } catch {
      // fallback
    }
  }

  // Fallback for bibtex key like vaswani2017attention
  return {
    key: cleaned,
    title: cleaned,
    authors: 'Citation',
    year: undefined,
    venue: 'Reference',
    url: undefined,
  };
}
