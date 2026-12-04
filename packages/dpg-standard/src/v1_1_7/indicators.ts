import type { Indicator } from '../types';

// Requirement text adapted from DPGAlliance/DPG-Standard standard.md (CC BY-SA 4.0); see ATTRIBUTION.md.
const ref = (anchor: string) =>
  `https://github.com/DPGAlliance/DPG-Standard/blob/11d578e4f894dd33ec0161fdf431e6aeb2df147d/standard.md#${anchor}`;

export const indicators: Indicator[] = [
  {
    id: '1',
    name: 'Relevance to Sustainable Development Goals',
    requirementRef: ref('1'),
    requirement:
      'Digital public goods must demonstrate relevance to advancing the Sustainable Development Goals (SDGs).',
  },
  {
    id: '2',
    name: 'Use of Approved Open Licenses',
    requirementRef: ref('2'),
    requirement:
      'Digital public goods must demonstrate the use of an approved open license: OSI-approved for software, Creative Commons for content, Open Data Commons-approved for data.',
  },
  {
    id: '3',
    name: 'Clear Ownership',
    requirementRef: ref('3'),
    requirement:
      'Ownership of assets that the digital public good produces must be clearly defined and documented, for example through copyright, trademark or other publicly available information.',
  },
  {
    id: '4',
    name: 'Platform Independence',
    requirementRef: ref('4'),
    requirement:
      'When the digital public good has mandatory dependencies that create more restrictions than the original license, proving independence from the closed component(s) and/or indicating the existence of functional, open alternatives that can be used without significant changes to the core product is required.',
  },
  {
    id: '5',
    name: 'Documentation',
    requirementRef: ref('5'),
    requirement:
      'Digital public goods require documentation of the source code, use cases, and/or functional requirements, sufficient for a technical person unfamiliar with the project to launch and run it.',
  },
  {
    id: '6',
    name: 'Mechanism for Extracting Data and Content',
    requirementRef: ref('6'),
    requirement:
      'Digital public goods with non-personally identifiable information (PII) design for possibility of extracting or importing non-PII data and content from the system in a non-proprietary format.',
  },
  {
    id: '7',
    name: 'Adherence to Privacy and Applicable Laws',
    requirementRef: ref('7'),
    requirement:
      'Digital public goods must be designed and developed to comply with privacy and other applicable laws.',
  },
  {
    id: '8',
    name: 'Adherence to Standards & Best Practices',
    requirementRef: ref('8'),
    requirement:
      'Digital public goods must be designed and developed to align with relevant standards, best practices, and/or principles.',
  },
  {
    id: '9',
    name: 'Do No Harm By Design',
    requirementRef: ref('9'),
    requirement: 'Digital public goods must be designed to anticipate, prevent, and do no harm by design.',
  },
  {
    id: '9a',
    parent: '9',
    name: 'Data Privacy & Security',
    requirementRef: ref('9a'),
    requirement:
      'Digital public goods that collect, store and distribute personally identifiable (PII) data must demonstrate how they ensure the privacy, security and integrity of this data in addition to the steps taken to prevent adverse impacts resulting from its collection, storage and distribution.',
  },
  {
    id: '9b',
    parent: '9',
    name: 'Inappropriate & Illegal Content',
    requirementRef: ref('9b'),
    requirement:
      'Digital public goods that collect, store or distribute content must have policies identifying inappropriate and illegal content such as child sexual abuse materials in addition to processes for detecting, moderating, reporting and removing inappropriate/illegal content.',
  },
  {
    id: '9c',
    parent: '9',
    name: 'Protection from Harassment',
    requirementRef: ref('9c'),
    requirement:
      'If the digital public good facilitates interactions with or between users or contributors there must be a process for users and contributors to protect themselves against grief, abuse, and harassment. The project must have system(s) to address the safety and security of underage users.',
  },
];
