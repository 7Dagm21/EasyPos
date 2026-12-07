---
name: Change Request (CR)
about: Formal Change Request form aligned with EPOS-SCMP-001 Appendix A
title: "[CR-YYYY-NNN] Short summary of proposed change"
labels: ["change-request"]
assignees: []
---

## Change Request Record (EPOS-SCMP-001 Appendix A)

| Field | Details |
| :--- | :--- |
| **Request ID** | CR-2026-NNN |
| **Submission Date** | YYYY-MM-DD |
| **Requester Name & Role** | Name (Role) |
| **Change Category** | Corrective / Adaptive / Perfective / Preventive / Emergency |

### 1. Description and Reason
Describe the defect, enhancement, or requirement change and why it is needed.

### 2. Affected Configuration Items
- **CI IDs:** e.g., `EPOS-SRC-001`, `EPOS-DBS-001`
- **File Paths / Schemas:** List affected repository paths or database models.

### 3. Risk and Impact Analysis
- **Technical Risk:** Low / Medium / High
- **Database Migration Impact:** None / Forward-compatible migration / Schema change requiring CCB review
- **Test Coverage Requirements:** Specify unit/integration tests to add or update.

### 4. CCB / Module Lead Decision
- **Disposition:** Pending / Approved / Rejected / Deferred
- **Approving Authority & Date:**

### 5. Implementation & Verification
- **Assigned Developer:**
- **Branch Name:** `feature/CR-xxx-short-name`
- **Commit SHA:**
- **CI Workflow / Test Evidence:**
- **Peer Reviewer Sign-off:**

### 6. Closure
- **Merged PR #:**
- **CI Register / CHANGELOG Updated:** Yes / No
- **Closure Date:**
