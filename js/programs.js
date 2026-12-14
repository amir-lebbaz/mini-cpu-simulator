/**
 * Mini-CPU Simulator - Educational Sample Programs
 * Provides ready-to-run academic assembly programs demonstrating
 * arithmetic, branching, loops, memory manipulation, and status flags.
 */

export const SAMPLE_PROGRAMS = [
  {
    id: 'basic_arithmetic',
    name: '1. Basic Arithmetic (LOAD, ADD, SUB, STORE)',
    nameFr: '1. Arithmétique de base (LOAD, ADD, SUB, STORE)',
    description: 'Computes M[067h] = M[064h] + M[065h] - M[066h]. Demonstrates basic data path.',
    descriptionFr: 'Calcule M[067h] = M[064h] + M[065h] - M[066h]. Illustre le chemin de données élémentaire.',
    source: `; ============================================
; Program 1: Basic Arithmetic
; Computes: M[067h] = (M[064h] + M[065h]) - M[066h]
; ============================================
ORG 000h
    LOAD 064h      ; Load first operand into AC (5)
    ADD  065h      ; Add second operand (5 + 7 = 12)
    SUB  066h      ; Subtract third operand (12 - 3 = 9)
    STORE 067h     ; Save result (9) to M[067h]
    HALT           ; Stop execution

; Data Segment at 064h
ORG 064h
VAR_A:  DATA 0005h ; M[064h] = 5
VAR_B:  DATA 0007h ; M[065h] = 7
VAR_C:  DATA 0003h ; M[066h] = 3
RESULT: DATA 0000h ; M[067h] = Will hold 0009h
`
  },
  {
    id: 'countdown_loop',
    name: '2. Countdown Loop & Branching (JZ, JMP)',
    nameFr: '2. Boucle de décompte & Branchement (JZ, JMP)',
    description: 'Counts down from 4 to 0. Demonstrates JZ when Accumulator reaches zero.',
    descriptionFr: 'Décompte de 4 à 0. Démontre le saut conditionnel JZ lorsque l\'accumulateur atteint 0.',
    source: `; ============================================
; Program 2: Countdown Loop with JZ
; Decrements COUNT until it reaches zero.
; Demonstrates conditional jump and Z flag.
; ============================================
ORG 000h
LOOP:
    LOAD COUNT     ; AC <- COUNT
    SUB  ONE       ; AC <- AC - 1
    STORE COUNT    ; Save updated count back to memory
    JZ   DONE      ; If AC == 0 (Z=1), jump to DONE
    JMP  LOOP      ; Otherwise, repeat loop

DONE:
    HALT           ; Stop execution when finished

; Data Segment
ORG 020h
COUNT: DATA 0004h  ; Initial counter = 4
ONE:   DATA 0001h  ; Constant 1
`
  },
  {
    id: 'flags_demo',
    name: '3. Status Flags Trigger (Carry C & Overflow O)',
    nameFr: '3. Déclenchement des Indicateurs (Retenue C & Débordement O)',
    description: 'Demonstrates 16-bit signed overflow (7FFFh + 1) and unsigned carry (FFFFh + 1).',
    descriptionFr: 'Démontre le débordement signé (7FFFh + 1) et la retenue non signée (FFFFh + 1).',
    source: `; ============================================
; Program 3: Status Flags Demonstration
; Test 1: Signed Overflow (7FFFh + 1 -> 8000h)
;         Flags set: O=1 (Overflow), S=1 (Negative)
; Test 2: Unsigned Carry (FFFFh + 1 -> 0000h)
;         Flags set: C=1 (Carry), Z=1 (Zero)
; ============================================
ORG 000h
    ; --- Test 1: Signed Overflow ---
    LOAD MAX_POS   ; Load +32767 (7FFFh)
    ADD  ONE       ; 7FFFh + 0001h = 8000h (-32768)
    STORE RES_OVF  ; Check Flags: O=1, S=1!

    ; --- Test 2: Unsigned Carry & Zero ---
    LOAD MAX_UNS   ; Load 65535 (FFFFh)
    ADD  ONE       ; FFFFh + 0001h = 0000h (exceeds 16-bit)
    STORE RES_CRY  ; Check Flags: C=1, Z=1!
    HALT

ORG 030h
MAX_POS: DATA 7FFFh ; +32767 (Max 16-bit signed integer)
MAX_UNS: DATA FFFFh ; 65535 (Max 16-bit unsigned integer)
ONE:     DATA 0001h ; 1
RES_OVF: DATA 0000h ; Will store 8000h
RES_CRY: DATA 0000h ; Will store 0000h
`
  },
  {
    id: 'multiplication',
    name: '4. Multiplication via Repeated Addition (X × Y)',
    nameFr: '4. Multiplication par Additions Répétées (X × Y)',
    description: 'Computes PRODUCT = X * Y (3 * 4 = 12) using a software loop.',
    descriptionFr: 'Calcule PRODUIT = X * Y (3 * 4 = 12) à l\'aide d\'une boucle logicielle.',
    source: `; ============================================
; Program 4: Multiplication (X * Y)
; Multiplies X (3) by Y (4) = 12 (000Ch)
; ============================================
ORG 000h
    ; Initialize product to 0
    LOAD ZERO
    STORE PROD

MULT_LOOP:
    ; Check if counter Y reached 0
    LOAD Y
    JZ   MULT_END  ; If Y == 0, multiplication complete

    ; Y = Y - 1
    SUB  ONE
    STORE Y

    ; PROD = PROD + X
    LOAD PROD
    ADD  X
    STORE PROD

    JMP  MULT_LOOP ; Next iteration

MULT_END:
    LOAD PROD      ; Load final result into AC
    HALT

ORG 040h
X:    DATA 0003h   ; Multiplicand = 3
Y:    DATA 0004h   ; Multiplier = 4
PROD: DATA 0000h   ; Result will be 000Ch (12)
ONE:  DATA 0001h   ; Constant 1
ZERO: DATA 0000h   ; Constant 0
`
  },
  {
    id: 'sum_n',
    name: '5. Sum of First N Numbers (1 + 2 + ... + N)',
    nameFr: '5. Somme des N premiers entiers (1 + 2 + ... + N)',
    description: 'Accumulates 1 + 2 + 3 + 4 + 5 = 15 (000Fh) in a loop.',
    descriptionFr: 'Calcule la somme 1 + 2 + 3 + 4 + 5 = 15 (000Fh) dans une boucle.',
    source: `; ============================================
; Program 5: Sum of First N Integers
; Computes 1 + 2 + 3 + 4 + 5 = 15 (000Fh)
; ============================================
ORG 000h
    LOAD ZERO
    STORE SUM

SUM_LOOP:
    LOAD N
    JZ   FINISH     ; When N == 0, stop

    ; SUM = SUM + N
    LOAD SUM
    ADD  N
    STORE SUM

    ; N = N - 1
    LOAD N
    SUB  ONE
    STORE N

    JMP  SUM_LOOP

FINISH:
    LOAD SUM       ; Final sum in AC (000Fh = 15)
    HALT

ORG 050h
N:    DATA 0005h   ; N = 5
SUM:  DATA 0000h   ; Output
ONE:  DATA 0001h
ZERO: DATA 0000h
`
  }
];
