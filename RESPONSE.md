# Part A: Product Thinking (Optional)

## 1. Questions I Would Ask

I would not build the request exactly as asked. A hard block on every suggestion helps some stakeholders and hurts others, so first I want to understand the problem behind the request.

### About the request itself (customer)

- What happened that made you ask for this? Was there a specific incident?
- Who are the "users" here: writers, editors, everyone?
- What would success look like in 3 months?

### Fewer review rounds

- How many review rounds does a typical piece of content go through today, and how many should it?
- When a reviewer sends content back, how often is it for something the AI had already flagged?
- Are the people skipping suggestions a few users or most of them?

### Audit trail

- Why do you need the audit trail: compliance, responsibility, settling disputes?
- Who reads it, and when? Do they need to export it, for example for an audit? How long must it be kept?
- What should each record contain? My starting list:
  - the suggestion itself
  - the user's response (accepted, dismissed, ...)
  - where in the content the suggestion was
  - who responded and when
  - which version of the content it applied to
- When someone dismisses a suggestion, should they give a reason? Always, never, or only for serious suggestions?

### Friction

- What categories of suggestions does the AI produce today? Is there a severity level?
- How many suggestions does a typical piece of content get?
- Could only some categories block submission (for example, not nitpicks or style)?
- If some suggestions can be skipped, is it enough for the audit trail to record them as "submitted without response"?
- Who decides which categories block: us for everyone, or each customer in their settings?
- Would bulk responses help, for example "dismiss all style suggestions" in one click?
- When a user accepts a suggestion, does that just mean they agree, or should the platform apply the change for them?

## 2. How I Would Gather More Information

For each question above, I would look for the answer in three places: the data the platform already has, the app itself, and people inside our own company.

### Why the customer asked for this

- **Sales reps:** why the customer bought the product and what they were promised.
- **Account manager / customer success:** they look after the customer day to day and usually know about recent incidents.
- **Support team:** the customer's tickets show what they have complained about.
- If "unavailable" only means the one person who made the request, I would try to talk to one of the customer's **human reviewers**. They know best why content gets sent back.

### Review rounds

- **Review history in the database:** how many rounds content goes through today.
- **Reviewers' send-back comments:** compare them with the AI suggestions on the same content. If reviewers often send content back for something the AI had already flagged and the user ignored, the problem is real. If not, a block won't help.
- **Who skips suggestions:** a few users or most of them.

### The audit trail

- **Legal team:** what an audit trail must contain to count for compliance.
- **Account managers:** different customers may need different data, which suggests the rules should be a per-customer setting.
- **The app and database:** what is already recorded today when a suggestion is shown, accepted or ignored.

### Other customers

- **Account managers and support for other customers:** whether anyone else has asked for this, or would be annoyed by a hard block.
- **Usage data across customers:** how other customers respond to suggestions today.

## 3. Developer Ready Ticket

### Require responses to important AI suggestions before submitting for review

**As a** content reviewer, **I want** the important AI suggestions to be answered before content reaches me, **so that** I don't send content back for issues the AI already flagged, and there's a record of how each suggestion was handled.

#### Why

A customer wants submission blocked until every AI suggestion has a response. Users skip obvious suggestions (extra review rounds), and there's no record that suggestions were considered. But blocking on *every* suggestion adds friction. So we block only on the categories each customer chooses, make responding quick, and record everything.

**Success:**

- Fewer review rounds caused by issues the AI had already flagged.
- Every suggestion on submitted content has a recorded outcome.
- Submitting doesn't become noticeably slower for users.

#### Done when

- [ ] Users can **accept** or **dismiss** each suggestion. Dismissing a suggestion in a blocking category needs a reason.
- [ ] A customer admin chooses which **categories block** submission. Default: none (no change for other customers). The customer who asked can make every category block.
- [ ] **Submit is blocked** for unanswered blocking suggestions. Example: "legal" blocks, "style" doesn't.
  - If a legal suggestion is unanswered, Submit is disabled. The screen shows how many are left and links to the first one.
  - If the same content is submitted through the API, the server rejects it.
  - If a user dismisses a legal suggestion without a reason, the dismissal isn't saved and a reason is asked for.
  - If a style suggestion is unanswered, Submit still works and the suggestion is saved as "submitted without response".
- [ ] Content with no AI suggestions can be submitted as before.
- [ ] On submit, unanswered suggestions are saved as **"submitted without response"**.
- [ ] Every response goes into an **audit trail**: suggestion, category, position, response, reason, who, when, content version. Reviewers can see it, and users can't edit it.

#### Assumptions

- Every suggestion has a category and a stable ID.
- Content has versions (or we record one at submit).
- Each customer has an admin who can change team settings.

#### Open questions

- **Which categories should block for this customer?**
  Owner: customer, via account manager. Doesn't block the start of work, since it's a setting.
- **What happens to responses when content is edited and new suggestions appear?**
  Owner: product + AI team. **Blocks the start of work**, because it affects how responses are stored.
- **How long must audit records be kept, and must they be exportable?**
  Owner: legal. Doesn't block the start of work: the audit events can be recorded first, but this must be settled before release.
- **Does accepting a suggestion apply its change, or only record that the user agrees?**
  Owner: product + design. Affects the response controls and how they work with the editor.

#### Dependencies

- **AI team:** category and stable ID on suggestions.
- **Legal:** audit trail contents and retention.
- **Design:** response controls, disabled-submit message, settings screen.
- **Account manager:** confirm the approach with the customer before release.

#### If the estimate is too big

Split into two tickets: (1) responses + audit trail, then (2) blocking + per-customer settings.

Bulk responses (accept or dismiss a whole category at once) are a follow-up, if the data shows answering one by one is too slow.
