import type { Lesson } from '../../../schema';
import { relationalModelingSummary } from '../summaries';

export const relationalModeling: Lesson = {
  ...relationalModelingSummary,

  mentalModel: {
    headline: 'Store every fact once, then join the facts back together when you need them.',
    body: [
      {
        type: 'p',
        text: 'ShopStack started with one spreadsheet: one row per order, with the customer email, the city and a text cell listing the items. It worked for 50 orders. At 50,000 orders the same customer email appears in hundreds of rows, and changing it means finding every copy.',
      },
      {
        type: 'p',
        text: 'A relational database stores data in [[relational-table|tables]]: rows with fixed columns. The trick is deciding which facts go in which table. Each table describes one kind of thing (a customer, an order, a product), and each row is identified by a [[primary-key|primary key]].',
      },
      {
        type: 'p',
        text: 'Some columns decide others. If you know `customer_id` you know `customer_email`; if you know `product_id` you know `unit_price`. These rules are [[functional-dependency|functional dependencies]], and they tell you where each column belongs: next to the key that decides it.',
      },
      {
        type: 'list',
        items: [
          '**1NF**: one value per cell. A cell like "SKU-101 x2, SKU-204 x1" becomes two rows.',
          '**2NF**: with a composite key such as (order_id, product_id), no column may depend on only half of it. `product_name` depends on `product_id` alone, so it moves out.',
          '**3NF**: no column may depend on another non-key column. `customer_email` depends on `customer_id`, not on the order, so it moves to a customers table.',
        ],
      },
      {
        type: 'p',
        text: 'This process is [[normalization]]. The reward is that [[data-anomaly|update, insert and delete anomalies]] become impossible by design. Tables point at each other with [[foreign-key|foreign keys]], and a [[sql-join|JOIN]] puts the full picture back together when you query.',
      },
      {
        type: 'callout',
        tone: 'info',
        title: 'Normalize first, denormalize on purpose',
        text: 'Start in 3NF. Copy data on purpose only when you can name the reason, such as freezing the price a customer actually paid on the order line.',
      },
    ],
  },

  diagram: {
    kind: 'flow',
    title: 'From one sheet to four tables',
    description:
      'The orders_sheet is split into customers, orders, order_items and products. orders points at customers through customer_id. order_items points at orders through order_id and at products through product_id.',
    nodes: [
      {
        id: 'sheet',
        label: 'orders_sheet',
        sublabel: 'everything in one row',
        row: 0,
        col: 0,
        kind: 'data',
      },
      {
        id: 'customers',
        label: 'customers',
        sublabel: 'PK customer_id',
        row: 0,
        col: 1,
        kind: 'data',
      },
      {
        id: 'orders',
        label: 'orders',
        sublabel: 'PK order_id, FK customer_id',
        row: 1,
        col: 1,
        kind: 'data',
      },
      {
        id: 'items',
        label: 'order_items',
        sublabel: 'PK (order_id, product_id)',
        row: 1,
        col: 2,
        kind: 'data',
      },
      {
        id: 'products',
        label: 'products',
        sublabel: 'PK product_id',
        row: 0,
        col: 2,
        kind: 'data',
      },
    ],
    edges: [
      { from: 'sheet', to: 'customers', label: 'split', step: 1 },
      { from: 'sheet', to: 'orders', label: 'split', step: 1 },
      { from: 'orders', to: 'customers', label: 'customer_id', step: 2 },
      { from: 'items', to: 'orders', label: 'order_id', step: 3 },
      { from: 'items', to: 'products', label: 'product_id', step: 3 },
    ],
    steps: [
      {
        step: 1,
        text: 'Each kind of thing gets its own table: customers and orders are separated from the sheet.',
      },
      {
        step: 2,
        text: 'An order keeps only the customer_id. The email and city live once, in customers.',
      },
      {
        step: 3,
        text: 'Each order line becomes one row in order_items, pointing at the order and the product.',
      },
    ],
  },

  widget: {
    widgetId: 'normalization-lab',
    intro: [
      {
        type: 'p',
        text: 'Here is the real ShopStack sheet. Split it into tables, pick primary keys, and watch the anomaly list shrink. The lab checks your design against the business rules listed under Model limits.',
      },
    ],
    tasks: [
      'Read the anomalies for the starting sheet. Which one would hurt the support team most?',
      'Split the items cell into rows. Make (order_id, product_id) the primary key. Which normal form do you reach?',
      'Add a products table keyed by product_id and move product_name and unit_price into it. Remove them from the sheet.',
      'Finish 3NF on your own, then compare with "Show a 3NF solution".',
    ],
  },

  trap: {
    title: 'The customer email that lived in 4,000 rows',
    scenario: [
      {
        type: 'p',
        text: 'An early ShopStack schema copied `customer_email` onto every row of `orders` "to save a join". A customer asks support to change their email after a breach of their old mailbox.',
      },
    ],
    symptom: [
      {
        type: 'p',
        text: 'Support runs an UPDATE on the orders from the last month. Password-reset emails, which read the newest order, go to the new address. Shipping notifications, which read the order being shipped, keep going to the old address for older orders. The customer sees half their mail going to a mailbox they no longer control.',
      },
      {
        type: 'code',
        lang: 'sql',
        code: 'SELECT customer_email, count(*)\nFROM orders WHERE customer_id = 42\nGROUP BY customer_email;\n\n-- customer_email          | count\n-- old@shopstack.example   |  3912\n-- new@shopstack.example   |   117',
        caption: 'One customer, two emails: the database disagrees with itself.',
      },
    ],
    rootCause: [
      {
        type: 'p',
        text: 'The email depends on `customer_id`, not on the order (a [[functional-dependency]] on a non-key column), so storing it in `orders` breaks 3NF. Every copy is a chance for an [[data-anomaly|update anomaly]].',
      },
    ],
    fix: [
      {
        type: 'p',
        text: 'Move the email to `customers`, keep only `customer_id` in `orders` with a [[foreign-key|foreign key]], and read the email with a join.',
      },
      {
        type: 'code',
        lang: 'sql',
        code: 'SELECT o.order_id, c.customer_email\nFROM orders o\nJOIN customers c ON c.customer_id = o.customer_id\nWHERE o.order_id = 1001;',
      },
    ],
    prevention: [
      {
        type: 'list',
        items: [
          'For every column, ask "which key decides this value?" and store it next to that key.',
          'Copy data on purpose only for facts that must not change later, such as the price paid, and name the column so (`price_paid_cents`).',
          'Add foreign key constraints so orphan rows cannot be created.',
        ],
      },
    ],
  },

  quickCheck: [
    {
      id: 'q1-first-normal-form',
      type: 'single',
      prompt: [
        { type: 'p', text: 'Which change takes the orders sheet from "not even 1NF" to 1NF?' },
      ],
      options: [
        { id: 'a', text: 'Moving the email to a customers table.' },
        {
          id: 'b',
          text: 'Splitting the items cell "SKU-101 x2, SKU-204 x1" into one row per order line.',
        },
        { id: 'c', text: 'Adding an index on order_id.' },
      ],
      correct: 'b',
      hints: [
        '1NF is about what a single cell may contain.',
        'First normal form requires atomic values: one value per cell, no lists.',
        'Only one option removes a list from a cell.',
      ],
      explanation: [
        {
          type: 'p',
          text: '1NF means every cell holds a single value. The items cell holds a list, so it must become one row per order line. The other two changes do not touch that rule.',
        },
      ],
    },
    {
      id: 'q2-partial-dependency',
      type: 'single',
      prompt: [
        {
          type: 'p',
          text: 'A table order_lines has primary key (order_id, product_id) and columns qty and product_name. Which normal form does product_name break?',
        },
      ],
      options: [
        { id: 'a', text: '1NF' },
        { id: 'b', text: '2NF, because product_name depends on only part of the key.' },
        { id: 'c', text: '3NF, because product_name depends on qty.' },
      ],
      correct: 'b',
      hints: [
        'Ask which key column decides product_name.',
        '2NF forbids non-key columns that depend on only part of a composite key.',
        'product_name is decided by product_id alone, and product_id is half of the key.',
      ],
      explanation: [
        {
          type: 'p',
          text: 'product_name depends on product_id, which is only part of the composite key. That is a partial dependency, which 2NF removes by moving product_name to a products table.',
        },
      ],
    },
    {
      id: 'q3-anomalies',
      type: 'multi',
      prompt: [
        {
          type: 'p',
          text: 'All customer data lives on the order rows. Which problems can happen? Select all that apply.',
        },
      ],
      options: [
        { id: 'a', text: 'A new customer who has not ordered yet cannot be stored.' },
        {
          id: 'b',
          text: "Deleting a customer's only order also deletes the customer's email and city.",
        },
        { id: 'c', text: 'Changing an email requires updating many rows.' },
        { id: 'd', text: 'The database can no longer enforce a primary key.' },
      ],
      correct: ['a', 'b', 'c'],
      hints: [
        'There are three classic anomaly types. Which options match them?',
        'Insert, delete and update anomalies all come from storing one fact in rows that exist for another reason.',
        'Three options are anomalies. The primary key on order_id still works fine.',
      ],
      explanation: [
        {
          type: 'p',
          text: 'A is an insert anomaly, B a delete anomaly and C an update anomaly. The orders table can still have a perfectly valid primary key; the problem is where the customer facts live.',
        },
      ],
    },
    {
      id: 'q4-design-order',
      type: 'order',
      prompt: [{ type: 'p', text: 'Put these normalization steps in a sensible order.' }],
      items: [
        {
          id: 'third',
          text: 'Move columns that depend on a non-key column (customer email) to their own table.',
        },
        { id: 'first', text: 'Split list cells so every cell holds one value.' },
        { id: 'keys', text: 'Choose a primary key for each row.' },
        {
          id: 'second',
          text: 'Move columns that depend on part of a composite key (product name) to their own table.',
        },
      ],
      correctOrder: ['first', 'keys', 'second', 'third'],
      hints: [
        'The normal forms build on each other: 1NF, then 2NF, then 3NF.',
        'You cannot talk about "part of the key" until you have chosen the key.',
        'Atomic cells, then keys, then partial dependencies, then transitive dependencies.',
      ],
      explanation: [
        {
          type: 'p',
          text: 'Make cells atomic (1NF), pick keys, remove partial dependencies (2NF), then remove dependencies on non-key columns (3NF).',
        },
      ],
    },
  ],

  glossaryTerms: [
    'relational-table',
    'primary-key',
    'foreign-key',
    'sql-join',
    'functional-dependency',
    'normalization',
    'data-anomaly',
  ],
};
