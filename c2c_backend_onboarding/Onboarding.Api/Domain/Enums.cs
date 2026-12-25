namespace Onboarding.Api.Domain;

// ชื่อเมื่อส่งออกเป็น JSON ขึ้นต้นด้วยตัวเล็ก ตรงกับ src/domain/types.ts
public enum Department { Hr, It, Ga, Payroll, Training, Safety, Manager }
public enum RoleKind { Hire, Hr, Manager, Team }
public enum Stage { Prep, Day1, Month }
public enum Workplace { Office, Site }
public enum TaskState { Todo, Doing, Done, Blocked, Cancelled }
public enum DocState { Missing, Pending, Approved, Rejected }
public enum DocType { Contract, IdCard, HouseReg, Education, BankBook, Medical, Photo, Tax }
public enum ProbationResult { Passed, Failed }
public enum GoalState { Todo, Doing, Done, Confirmed }
public enum CourseCategory { Company, Culture, Rules, Tools, Job, Safety }
public enum RequestKind { Need, Advice, Other }
public enum ProblemArea { Work, Equipment, People, Training, Benefit, Place }
public enum GoalHealth { Planned, OnTrack, Quiet, Late, Blocked, Waiting, Confirmed }
public enum CaseStatus { Received, PendingReview, InfoRequired, Preparing, Ready, InProgress, Completed, Cancelled }
public enum RoundState { Upcoming, Open, Answered, Missed }
