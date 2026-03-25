export const SQL_LESSONS = [
  {
    id: 1,
    title: "The SELECT Statement",
    level: "Beginner",
    description: "Learn how to retrieve data from a table. The SELECT statement is the foundation of all SQL queries.",
    instructions: "Drag a SELECT block and a FROM block. Select all columns (*) from the 'users' table.",
    targetTable: "users",
    expectedNodes: ["SELECT", "FROM"],
    hint: "Connect SELECT to FROM and select '*' in the SELECT block."
  },
  {
    id: 2,
    title: "Filtering with WHERE",
    level: "Beginner",
    description: "WHERE clause allows you to filter records that fulfill a specified condition.",
    instructions: "Find all users where 'age' is greater than 25.",
    targetTable: "users",
    expectedNodes: ["SELECT", "FROM", "WHERE"],
    hint: "Add a WHERE block after FROM. Set column to 'age', operator to '>', and value to '25'."
  },
  {
    id: 3,
    title: "Ordering Results",
    level: "Intermediate",
    description: "ORDER BY keyword is used to sort the result-set in ascending or descending order.",
    instructions: "Select all users and sort them by 'name' in Ascending order.",
    targetTable: "users",
    expectedNodes: ["SELECT", "FROM", "ORDER"],
    hint: "Use the ORDER BY block at the end of your chain."
  },
  {
    id: 4,
    title: "Grouping & Aggregates",
    level: "Advanced",
    description: "GROUP BY statement groups rows that have the same values into summary rows.",
    instructions: "Group users by 'city' and count how many users are in each city.",
    targetTable: "users",
    expectedNodes: ["SELECT", "FROM", "GROUP", "AGGREGATE"],
    hint: "Add an AGGREGATE block with 'COUNT' and '*' function, then a GROUP BY block for 'city'."
  }
];
