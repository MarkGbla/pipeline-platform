/** Licenses on the DPGA approved lists (OSI for software, Creative Commons for content, Open Data Commons for data). */
export const APPROVED_LICENSES = new Set([
  'MIT',
  'Apache-2.0',
  'BSD-2-Clause',
  'BSD-3-Clause',
  'ISC',
  'MPL-2.0',
  'EPL-2.0',
  'GPL-2.0',
  'GPL-3.0',
  'LGPL-2.1',
  'LGPL-3.0',
  'AGPL-3.0',
  'EUPL-1.2',
  'Unlicense',
  '0BSD',
  'Zlib',
  'BSL-1.0',
  'CC0-1.0',
  'CC-BY-4.0',
  'CC-BY-SA-4.0',
  'ODbL-1.0',
  'ODC-By-1.0',
  'PDDL-1.0',
]);

// Ordered: more specific texts first (LGPL/AGPL before GPL, BSD-3 before BSD-2).
const SIGNATURES: [string, RegExp][] = [
  ['AGPL-3.0', /GNU AFFERO GENERAL PUBLIC LICENSE\s+Version 3/i],
  ['LGPL-3.0', /GNU LESSER GENERAL PUBLIC LICENSE\s+Version 3/i],
  ['LGPL-2.1', /GNU LESSER GENERAL PUBLIC LICENSE\s+Version 2\.1/i],
  ['GPL-3.0', /GNU GENERAL PUBLIC LICENSE\s+Version 3/i],
  ['GPL-2.0', /GNU GENERAL PUBLIC LICENSE\s+Version 2/i],
  ['Apache-2.0', /Apache License,?\s+Version 2\.0/i],
  ['MPL-2.0', /Mozilla Public License,?\s+(Version|v\.?)\s*2\.0/i],
  ['EPL-2.0', /Eclipse Public License\s*-?\s*v?\s*2\.0/i],
  ['EUPL-1.2', /European Union Public Licen[cs]e\s+v?\.?\s*1\.2/i],
  ['BSL-1.0', /Boost Software License\s*-?\s*Version 1\.0/i],
  ['CC-BY-SA-4.0', /Attribution-ShareAlike 4\.0 International/i],
  ['CC-BY-4.0', /Attribution 4\.0 International/i],
  ['CC0-1.0', /CC0 1\.0 Universal/i],
  ['ODbL-1.0', /Open Database License/i],
  ['ODC-By-1.0', /Open Data Commons Attribution License/i],
  ['PDDL-1.0', /Public Domain Dedication and License/i],
  ['Unlicense', /This is free and unencumbered software released into the public domain/i],
  ['BSD-3-Clause', /Redistribution and use in source and binary forms[\s\S]*Neither the name/i],
  ['BSD-2-Clause', /Redistribution and use in source and binary forms/i],
  ['ISC', /Permission to use, copy, modify, and\/or distribute this software for any purpose/i],
  ['MIT', /Permission is hereby granted, free of charge, to any person obtaining a copy/i],
];

/** Pure: SPDX identifier from a license file, or null if unrecognised. */
export function detectSpdx(text: string): string | null {
  const tag = text.match(/SPDX-License-Identifier:\s*([A-Za-z0-9.+-]+)/);
  if (tag) return tag[1]!.replace(/-only$|-or-later$|\+$/, '');
  return SIGNATURES.find(([, re]) => re.test(text))?.[0] ?? null;
}
