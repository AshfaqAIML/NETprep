import type { GateDaQuestion } from './types'

/**
 * GATE-DA bank — Programming, Data Structures and Algorithms batch 3.
 *
 * Linked-list manipulation and binary search trees, completing the
 * data-structure coverage of section GATE-DA-S04 of the official GATE 2027
 * DA syllabus.
 */
export const questions: GateDaQuestion[] = [
  {
    code: 'GDA-PDA-015',
    examName: 'GATE DA',
    area: 'PDA',
    gateSection: 'data-science-ai',
    paper: 'II',
    subject: 'Data Science & Artificial Intelligence',
    unit: 'Programming, Data Structures and Algorithms',
    topic: 'Linked Lists',
    subtopic: 'Inserting after the head',
    responseType: 'single',
    questionType: 'mcq',
    marks: 2,
    difficulty: 'medium',
    cognitiveSkill: 'apply',
    presentationType: 'code',
    codeSnippet:
      'class Node:\n    def __init__(self, value):\n        self.value = value\n        self.next = None\n\nhead = Node(1)\nhead.next = Node(2)\nhead.next.next = Node(3)\n\nx = Node(9)\nx.next = head.next\nhead.next = x',
    questionText:
      'A singly linked list initially holds 1 → 2 → 3. The code above inserts a new node with value 9. What is the resulting list?',
    options: {
      A: '9 → 1 → 2 → 3',
      B: '1 → 2 → 9 → 3',
      C: '1 → 9 → 2 → 3',
      D: '1 → 2 → 3 → 9',
    },
    correctAnswer: 'C',
    explanation:
      'The two-pointer order matters: x.next = head.next first saves the address of the node 2, then head.next = x links 1 to the new node. Reversing those statements would orphan the entire tail (x.next would point to itself, losing 2 → 3). The result is 1 → 9 → 2 → 3. Singly linked lists cannot walk backward, which is why insertion at the head is O(1) while searching for a predecessor is O(n).',
    source: 'NETPrep GATE-DA original practice bank',
    sourceType: 'practice',
    provenance:
      'Original linked-list question written for NETPrep; the snippet was executed by the verification harness as evidence.',
    verification: {
      kind: 'code',
      language: 'python',
      code: 'class Node:\n    def __init__(self, value):\n        self.value = value\n        self.next = None\n\nhead = Node(1)\nhead.next = Node(2)\nhead.next.next = Node(3)\n\nx = Node(9)\nx.next = head.next\nhead.next = x\n\nout = []\nnode = head\nwhile node:\n    out.append(str(node.value))\n    node = node.next\nprint(" ".join(out))',
      expectedOutput: '1 9 2 3',
      answerMatch: '1 → 9 → 2 → 3',
    },
    tags: ['code', 'python', 'linked-list'],
    learningObjective: 'Trace a two-pointer insertion into a singly linked list.',
    batch: 'PDA-B3',
  },
  {
    code: 'GDA-PDA-016',
    examName: 'GATE DA',
    area: 'PDA',
    gateSection: 'data-science-ai',
    paper: 'II',
    subject: 'Data Science & Artificial Intelligence',
    unit: 'Programming, Data Structures and Algorithms',
    topic: 'Trees',
    subtopic: 'Binary search tree inorder traversal',
    responseType: 'single',
    questionType: 'mcq',
    marks: 2,
    difficulty: 'medium',
    cognitiveSkill: 'apply',
    presentationType: 'code',
    codeSnippet:
      'def insert(root, value):\n    if root is None:\n        return Node(value)\n    if value < root.value:\n        root.left = insert(root.left, value)\n    else:\n        root.right = insert(root.right, value)\n    return root',
    questionText:
      'The keys 50, 30, 70, 20 and 40 are inserted (in that order) into an initially empty binary search tree using the standard insertion routine shown. What is the inorder traversal of the resulting tree?',
    options: {
      A: '20, 30, 40, 50, 70',
      B: '50, 30, 70, 20, 40',
      C: '50, 30, 20, 40, 70',
      D: '20, 40, 30, 70, 50',
    },
    correctAnswer: 'A',
    explanation:
      'The BST invariant keeps every left subtree smaller and every right subtree larger than its root, so an inorder traversal (left, node, right) visits keys in sorted order regardless of the insertion sequence: 20, 30, 40, 50, 70. Option B is the insertion order and C is the preorder traversal of this particular tree — neither matches inorder. The shape of the tree depends on insertion order, but the inorder sequence never does.',
    source: 'NETPrep GATE-DA original practice bank',
    sourceType: 'practice',
    provenance:
      'Original BST question written for NETPrep; the insertions and the inorder traversal were executed by the verification harness as evidence.',
    verification: {
      kind: 'code',
      language: 'python',
      code: 'class Node:\n    def __init__(self, value):\n        self.value = value\n        self.left = None\n        self.right = None\n\ndef insert(root, value):\n    if root is None:\n        return Node(value)\n    if value < root.value:\n        root.left = insert(root.left, value)\n    else:\n        root.right = insert(root.right, value)\n    return root\n\ndef inorder(node, out):\n    if node:\n        inorder(node.left, out)\n        out.append(str(node.value))\n        inorder(node.right, out)\n\nroot = None\nfor v in [50, 30, 70, 20, 40]:\n    root = insert(root, v)\nout = []\ninorder(root, out)\nprint(", ".join(out))',
      expectedOutput: '20, 30, 40, 50, 70',
      answerMatch: '20, 30, 40, 50, 70',
    },
    tags: ['code', 'python', 'tree', 'bst'],
    learningObjective: 'Insert keys into a BST and derive its inorder traversal.',
    batch: 'PDA-B3',
  },
]
