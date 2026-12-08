# Rubric

This is the rubric the professor used. Each question is scored 0 to 4.

## Q1. Why is looking up a key in a hash table usually fast, and when does it get slow?

- **4:** Explains that the hash function turns the key into a slot, so you jump straight there instead of searching. Also explains when it slows down: many keys landing in the same slot (collisions), from a bad hash function or a table that's too full. Mentions the worst case is checking every item, O(n), or that resizing fixes a full table.
- **3:** Both parts are there, but one is vague. For example, "it gets slow with collisions" with no idea what causes them.
- **2:** Gets only one part right. Usually explains the fast part and skips or gets wrong the slow part.
- **1:** Mentions hashing or keys but doesn't really explain anything, or has a big mistake (like saying hash tables are sorted).
- **0:** Wrong, blank, or not about the question.

## Q2. When would you pick a linked list over an array? Give one real reason.

- **4:** Gives a real reason tied to cost: lots of inserts or deletes at the front or in the middle, which a linked list does without shifting everything over (once you're at the node). Also names a downside: no fast access by index, so getting the 500th item means walking 500 nodes.
- **3:** A good reason, but no downside mentioned.
- **2:** A vague reason, like "it's dynamic" or "you don't need to know the size", without saying why that matters.
- **1:** Confused or mostly wrong, but shows some idea of what a linked list is.
- **0:** Wrong, blank, or not about the question.

## Q3. What happens when a recursive function has no base case, and how do you fix it?

- **4:** The function keeps calling itself, each call adds a frame to the call stack, and eventually the stack runs out: a stack overflow (a RecursionError in Python). The fix is a base case that returns without recursing, and each call has to move closer to it.
- **3:** Gets both the stack overflow and the base case fix, but doesn't say each call has to move toward the base case.
- **2:** Gets only one of the two parts.
- **1:** Vague. "It runs forever" or "infinite loop", with no fix.
- **0:** Wrong, blank, or not about the question.
