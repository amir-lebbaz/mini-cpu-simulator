/**
 * Mini-CPU Simulator - Constants and Definitions
 * Academic Computer Architecture Reference Model
 */

export const MEMORY_SIZE = 4096; // 12-bit addressing: 0x000 to 0xFFF
export const WORD_MASK = 0xFFFF; // 16-bit words
export const ADDR_MASK = 0x0FFF; // 12-bit address mask
export const OPCODE_MASK = 0xF000; // 4-bit opcode mask

export const OPCODES = {
  HALT:  0x0, // 0h: Stop execution
  LOAD:  0x1, // 1h: AC <- M[ad]
  ADD:   0x2, // 2h: AC <- AC + M[ad]
  STORE: 0x3, // 3h: M[ad] <- AC
  SUB:   0x4, // 4h: AC <- AC - M[ad]
  JMP:   0x5, // 5h: PC <- ad
  JZ:    0x6  // 6h: If AC == 0 (Z=1), PC <- ad
};

export const OPCODE_NAMES = {
  0x0: 'HALT',
  0x1: 'LOAD',
  0x2: 'ADD',
  0x3: 'STORE',
  0x4: 'SUB',
  0x5: 'JMP',
  0x6: 'JZ'
};

export const OPCODE_DESCRIPTIONS = {
  0x0: {
    en: 'HALT - Stop program execution',
    fr: 'HALT - Arrêt de l\'exécution du programme',
    rtl: 'Sequencer halts'
  },
  0x1: {
    en: 'LOAD ad - Load accumulator with memory word at address "ad"',
    fr: 'LOAD ad - Charge l\'accumulateur avec le mot mémoire à l\'adresse "ad"',
    rtl: 'AC ← M[ad]'
  },
  0x2: {
    en: 'ADD ad - Add memory word at address "ad" to accumulator',
    fr: 'ADD ad - Ajoute le mot mémoire à l\'adresse "ad" à l\'accumulateur',
    rtl: 'AC ← AC + M[ad]'
  },
  0x3: {
    en: 'STORE ad - Store accumulator content into memory address "ad"',
    fr: 'STORE ad - Stocke le contenu de l\'accumulateur à l\'adresse "ad"',
    rtl: 'M[ad] ← AC'
  },
  0x4: {
    en: 'SUB ad - Subtract memory word at address "ad" from accumulator',
    fr: 'SUB ad - Soustrait le mot mémoire à l\'adresse "ad" de l\'accumulateur',
    rtl: 'AC ← AC - M[ad]'
  },
  0x5: {
    en: 'JMP ad - Unconditional jump to memory address "ad"',
    fr: 'JMP ad - Saut inconditionnel à l\'adresse mémoire "ad"',
    rtl: 'PC ← ad'
  },
  0x6: {
    en: 'JZ ad - Jump to address "ad" if Accumulator is zero (Z flag = 1)',
    fr: 'JZ ad - Saut à l\'adresse "ad" si l\'accumulateur est nul (indicateur Z = 1)',
    rtl: 'if (Z == 1) PC ← ad'
  }
};

export const PHASES = {
  FETCH: 'FETCH',
  DECODE: 'DECODE',
  EXECUTE: 'EXECUTE'
};

export const BUS_TYPES = {
  ADDRESS: 'address', // Blue: carries 12-bit memory addresses
  DATA: 'data',       // Red: carries 16-bit words bidirectionally
  CONTROL: 'control'  // Amber/Green: Read/Write/ALU controls
};

export const TERMINOLOGY = {
  en: {
    title: 'Academic Mini-CPU & RAM Architecture Simulator',
    pc_name: 'PC',
    pc_full: 'Program Counter [12-bit]',
    pc_desc: 'Contains the memory address of the next instruction to fetch.',
    ri_name: 'RI / IR',
    ri_full: 'Instruction Register [16-bit]',
    ri_desc: 'Stores the currently executing instruction word (Opcode + Address).',
    ra_name: 'RA / MAR',
    ra_full: 'Memory Address Register [12-bit]',
    ra_desc: 'Holds the memory address to be read or written via the Address Bus.',
    dr_name: 'DR / MBR',
    dr_full: 'Data Register [16-bit]',
    dr_desc: 'Buffers the data word transferred to/from RAM via the Data Bus.',
    ac_name: 'AC',
    ac_full: 'Accumulator [16-bit]',
    ac_desc: 'Primary general-purpose register for arithmetic and logic results.',
    alu_name: 'ALU / UAL',
    alu_full: 'Arithmetic Logic Unit',
    alu_desc: 'Performs 16-bit additions, subtractions, and evaluates condition flags.',
    decoder_name: 'Instruction Decoder',
    decoder_full: 'Opcode Decoder [4-to-16]',
    decoder_desc: 'Decodes bits [15:12] to activate the corresponding control signals.',
    seq_name: 'Sequencer',
    seq_full: 'Micro-step Sequencer (T-States)',
    seq_desc: 'Generates clock-synchronized control pulses (T0, T1, ...) for micro-operations.',
    flags_name: 'Flags',
    flags_full: 'Status Flags Register [Z, C, S, O]',
    ram_name: 'Main Memory (RAM)',
    ram_full: '4K × 16-bit Words (000h - FFFh)'
  },
  fr: {
    title: 'Simulateur Interactif Mini-CPU & Mémoire Centrale (RAM)',
    pc_name: 'CO / PC',
    pc_full: 'Compteur Ordinal [12 bits]',
    pc_desc: 'Contient l\'adresse mémoire de la prochaine instruction à charger.',
    ri_name: 'RI / IR',
    ri_full: 'Registre d\'Instruction [16 bits]',
    ri_desc: 'Conserve l\'instruction en cours de décodage et d\'exécution (Code Opération + Adresse).',
    ra_name: 'RA / MAR',
    ra_full: 'Registre d\'Adresse [12 bits]',
    ra_desc: 'Reçoit l\'adresse mémoire ciblée lors d\'une lecture ou écriture.',
    dr_name: 'RM / DR',
    dr_full: 'Registre Mot / Données [16 bits]',
    dr_desc: 'Sert de tampon pour les mots échangés entre la mémoire et l\'unité de traitement.',
    ac_name: 'ACC / AC',
    ac_full: 'Accumulateur [16 bits]',
    ac_desc: 'Registre principal de travail pour stocker les opérandes et résultats de l\'UAL.',
    alu_name: 'UAL / ALU',
    alu_full: 'Unité Arithmétique et Logique',
    alu_desc: 'Effectue les calculs arithmétiques (addition, soustraction) et calcule les indicateurs.',
    decoder_name: 'Décodeur d\'Instruction',
    decoder_full: 'Décodeur de Code Opération [4 vers 16]',
    decoder_desc: 'Décode les bits [15:12] du RI pour générer les signaux de commande.',
    seq_name: 'Séquenceur',
    seq_full: 'Séquenceur de Micro-opérations (États T)',
    seq_desc: 'Cadence les phases (Recherche, Décodage, Exécution) au rythme des impulsions d\'horloge.',
    flags_name: 'Indicateurs (Flags)',
    flags_full: 'Registre d\'État [Z, C, S, O]',
    ram_name: 'Mémoire Centrale (RAM)',
    ram_full: '4K × Mots de 16 bits (000h - FFFh)'
  }
};
