/**
 * CUET PG Computer Science & IT (SCQP09) — Official-Pattern Original Demo Set (15 Questions)
 * 100% original educational questions covering core SCQP09 subjects.
 */
window.CUET_SETS = window.CUET_SETS || [];

window.CUET_SETS.push({
  id: "sample-scqp09-demo",
  title: "CUET PG SCQP09 Official-Pattern Demo (15 Questions)",
  subjectCode: "SCQP09",
  subjectName: "Computer Science and Information Technology",
  description:
    "Original 15-question demo covering Operating Systems, DSA, DBMS, Computer Networks, Digital Logic, C Programming, and TOC.",
  durationMinutes: 25,
  positiveMarks: 4,
  negativeMarks: 1,
  isSample: true,
  questions: [
    {
      id: 1,
      section: "Operating Systems",
      question:
        "Consider a system with 3 page frames (initially empty) and the following page reference string:<br><code>7, 0, 1, 2, 0, 3, 0, 4, 2, 3, 0, 3, 2</code><br>How many page faults occur using the <b>LRU (Least Recently Used)</b> page replacement algorithm?",
      options: ["8", "9", "10", "11"],
      correctIndex: 1,
      explanation:
        "Tracing LRU with 3 frames: 7(F), 0(F), 1(F), 2(F)->replaces 7, 0(hit), 3(F)->replaces 1, 0(hit), 4(F)->replaces 2, 2(F)->replaces 3, 3(F)->replaces 0, 0(F)->replaces 4, 3(hit), 2(hit). Total page faults = 9."
    },
    {
      id: 2,
      section: "Data Structures & Algorithms",
      question:
        "What is the worst-case time complexity of building a binary max-heap from an unsorted array of <code>n</code> elements using the bottom-up heapify (Floyd's) algorithm?",
      options: ["O(n log n)", "O(n)", "O(log n)", "O(n²)"],
      correctIndex: 1,
      explanation:
        "Bottom-up heap construction takes O(n) time in the worst case because most nodes are near the bottom of the tree and sift down very few levels."
    },
    {
      id: 3,
      section: "DBMS",
      question:
        "Which normal form eliminates all <b>transitive dependencies</b> of non-prime attributes on any candidate key?",
      options: [
        "First Normal Form (1NF)",
        "Second Normal Form (2NF)",
        "Third Normal Form (3NF)",
        "Fourth Normal Form (4NF)"
      ],
      correctIndex: 2,
      explanation:
        "2NF removes partial dependencies of non-prime attributes on candidate keys, while 3NF removes transitive dependencies of non-prime attributes on candidate keys."
    },
    {
      id: 4,
      section: "Computer Networks",
      question:
        "In IPv4 addressing, what is the broadcast address for the network <code>192.168.10.64/26</code>?",
      options: [
        "192.168.10.127",
        "192.168.10.128",
        "192.168.10.255",
        "192.168.10.95"
      ],
      correctIndex: 0,
      explanation:
        "A /26 subnet has 64 addresses (block size = 64). Starting at .64, the range is .64 to .127. The last address 192.168.10.127 is the broadcast address."
    },
    {
      id: 5,
      section: "C Programming",
      question:
        "What will be the output of the following C code snippet?<pre><code>#include &lt;stdio.h&gt;\nint main() {\n    int a = 5, b = 10;\n    int *p = &amp;a, *q = &amp;b;\n    *p = *q + 2;\n    printf(\"%d %d\", a, b);\n    return 0;\n}</code></pre>",
      options: ["5 10", "12 10", "10 12", "12 12"],
      correctIndex: 1,
      explanation:
        "*p refers to a and *q refers to b. Setting *p = *q + 2 assigns 10 + 2 = 12 to a, while b remains 10."
    },
    {
      id: 6,
      section: "Digital Logic",
      question:
        "What is the minimum number of 2-input NAND gates required to implement a 2-input <b>XOR</b> gate?",
      options: ["2", "3", "4", "5"],
      correctIndex: 2,
      explanation:
        "A 2-input XOR gate requires a minimum of 4 two-input NAND gates."
    },
    {
      id: 7,
      section: "Operating Systems",
      question:
        "Which CPU scheduling algorithm can suffer from the <b>convoy effect</b> when a long CPU-bound process arrives before several short I/O-bound processes?",
      options: [
        "Shortest Remaining Time First (SRTF)",
        "Round Robin (RR)",
        "First-Come, First-Served (FCFS)",
        "Multilevel Feedback Queue"
      ],
      correctIndex: 2,
      explanation:
        "In non-preemptive FCFS, short processes get stuck waiting behind one long CPU-bound process, known as the convoy effect."
    },
    {
      id: 8,
      section: "Data Structures & Algorithms",
      question:
        "Which tree traversal of a Binary Search Tree (BST) always produces the keys in <b>non-decreasing (sorted)</b> order?",
      options: ["Preorder", "Inorder", "Postorder", "Level-order"],
      correctIndex: 1,
      explanation:
        "Inorder traversal (Left → Root → Right) visits BST nodes in ascending sorted order."
    },
    {
      id: 9,
      section: "DBMS",
      question:
        "In SQL, which command is a <b>DDL (Data Definition Language)</b> statement that removes all rows from a table without logging individual row deletions and cannot normally be rolled back in standard auto-commit DDL?",
      options: ["DELETE", "TRUNCATE", "REMOVE", "PURGE ROW"],
      correctIndex: 1,
      explanation:
        "TRUNCATE is a DDL command that deallocates table data pages rather than deleting rows one by one like DML DELETE."
    },
    {
      id: 10,
      section: "Computer Networks",
      question:
        "Which protocol is used to resolve a known <b>IPv4 address</b> to its corresponding <b>MAC (hardware) address</b> on a local area network?",
      options: ["RARP", "ARP", "ICMP", "DHCP"],
      correctIndex: 1,
      explanation:
        "Address Resolution Protocol (ARP) maps an IPv4 network address to a link-layer MAC address."
    },
    {
      id: 11,
      section: "Theory of Computation",
      question:
        "Which of the following languages over the alphabet <code>{a, b}</code> is <b>NOT regular</b>?",
      options: [
        "{aⁿ bᵐ | n ≥ 0, m ≥ 0}",
        "{w ∈ {a, b}* | w ends with 'ab'}",
        "{aⁿ bⁿ | n ≥ 0}",
        "{(ab)ⁿ | n ≥ 0}"
      ],
      correctIndex: 2,
      explanation:
        "{aⁿ bⁿ | n ≥ 0} requires unbounded counting to match n a's with n b's, which cannot be recognized by a finite automaton (it is context-free)."
    },
    {
      id: 12,
      section: "Discrete Mathematics",
      question:
        "How many edges does a simple connected undirected graph with <code>n</code> vertices have if it is a <b>tree</b>?",
      options: ["n", "n − 1", "n + 1", "n(n − 1)/2"],
      correctIndex: 1,
      explanation:
        "Every tree on n vertices has exactly n − 1 edges."
    },
    {
      id: 13,
      section: "Digital Logic",
      question:
        "In IEEE-754 single-precision (32-bit) floating-point representation, how many bits are allocated for the <b>Sign</b>, <b>Exponent</b>, and <b>Mantissa (Fraction)</b> respectively?",
      options: [
        "1, 7, 24",
        "1, 8, 23",
        "1, 11, 20",
        "2, 8, 22"
      ],
      correctIndex: 1,
      explanation:
        "IEEE-754 32-bit single precision uses 1 sign bit, 8 biased exponent bits, and 23 fraction/mantissa bits."
    },
    {
      id: 14,
      section: "Data Structures & Algorithms",
      question:
        "What is the worst-case time complexity of inserting an element into a hash table of size <code>n</code> using separate chaining (assuming no rehashing and poor hash collisions)?",
      options: ["O(1)", "O(log n)", "O(n)", "O(n log n)"],
      correctIndex: 0,
      explanation:
        "Inserting at the head of a linked-list bucket in separate chaining takes O(1) time even in the worst case (searching/lookup is O(n))."
    },
    {
      id: 15,
      section: "Operating Systems",
      question:
        "Which of the following is <b>NOT</b> one of the four Coffman conditions required for a deadlock to occur?",
      options: [
        "Mutual Exclusion",
        "Hold and Wait",
        "Preemption",
        "Circular Wait"
      ],
      correctIndex: 2,
      explanation:
        "The four Coffman conditions are Mutual Exclusion, Hold and Wait, No Preemption (not Preemption), and Circular Wait."
    }
  ]
});
