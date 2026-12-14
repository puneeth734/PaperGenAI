/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  Department,
  User,
  Subject,
  FacultyAssignment,
  QuestionBankItem,
  ExamBlueprint,
  StudentPromotionRecord,
} from '../types/index.ts';
import { EXTRA_SUBJECT_QUESTION_BANKS } from './extraSubjectQuestions.ts';

export const INITIAL_DEPARTMENTS: Department[] = [
  {
    id: 'dept-mca-01',
    code: 'MCA',
    name: 'Department of Master of Computer Applications (MCA)',
    program: 'MCA',
    hodId: 'user-hod-01',
    hodName: 'Dr. Nagamani S',
    hodLecturerId: '122301107',
    totalFacultyCount: 7,
    totalStudentCount: 6,
    establishedYear: 2001,
    description: 'SJB Institute of Technology (SJBIT), Bengaluru - Department of Master of Computer Applications (MCA), accredited by NAAC with "A+" Grade and NBA, affiliated to Visvesvaraya Technological University (VTU), Belagavi.',
  },
  {
    id: 'dept-cse-01',
    code: 'CSE',
    name: 'Department of Computer Science & Engineering',
    program: 'B.E. Computer Science & Engineering',
    hodId: 'user-hod-cse',
    hodName: 'Dr. Prasad Babu',
    hodLecturerId: '110100201',
    totalFacultyCount: 3,
    totalStudentCount: 3,
    establishedYear: 2001,
    description: 'Premier department at SJBIT offering NBA-accredited undergraduate and doctoral programs with specialized centers in Artificial Intelligence, Cloud Computing, and Big Data Analytics.',
  },
];

export const INITIAL_DEPARTMENT: Department = INITIAL_DEPARTMENTS[0];

export const INITIAL_SPECIALIZATIONS = [
  'AI & ML',
  'Cyber Security',
  'Cloud Computing',
  'Data Science',
  'VLSI & Embedded Systems',
];

export const INITIAL_USERS: User[] = [
  {
    "id": "user-admin-01",
    "name": "Dr. Puttaraju",
    "email": "admin@college.edu",
    "role": "ADMIN",
    "departmentId": "dept-mca-01",
    "departmentName": "Department of Computer Applications (MCA)",
    "academicYear": "2025-2026",
    "status": "Active",
    "phone": "+91 98450 11223"
  },
  {
    "id": "user-hod-01",
    "name": "Dr. Nagamani S",
    "designation": "Associate Professor & HOD",
    "email": "nagamanis@sjbit.edu.in",
    "role": "HOD",
    "departmentId": "dept-mca-01",
    "departmentName": "Department of Computer Applications (MCA)",
    "employeeId": "122301107",
    "lecturerId": "122301107",
    "academicYear": "2025-2026",
    "status": "Active",
    "phone": "+91 98450 11001",
    "office": "HOD Cabin, Department of MCA, 2nd Floor, Block B",
    "researchInterests": "Data Mining, Artificial Intelligence, Curriculum Architecture",
    "bio": "Associate Professor & Head of the Department of MCA at SJBIT with extensive teaching and administrative leadership in autonomous university curriculum design."
  },
  {
    "id": "user-hod-cse",
    "name": "Dr. Prasad Babu",
    "designation": "Professor & HOD",
    "email": "prasadbabu@sjbit.edu.in",
    "role": "HOD",
    "departmentId": "dept-cse-01",
    "departmentName": "Department of Computer Science & Engineering",
    "employeeId": "110100201",
    "lecturerId": "110100201",
    "academicYear": "2025-2026",
    "status": "Active",
    "phone": "+91 98450 20001",
    "office": "HOD Cabin, CSE Block, 1st Floor",
    "researchInterests": "High Performance Computing, Cloud Infrastructures",
    "bio": "Professor & Head of Computer Science and Engineering with 20+ years of academic research in distributed systems."
  },
  {
    "id": "user-hod-ise",
    "name": "Dr. Manjunath K.V",
    "designation": "Professor & HOD",
    "email": "manjunathkv@sjbit.edu.in",
    "role": "HOD",
    "departmentId": "dept-ise-01",
    "departmentName": "Department of Information Science & Engineering",
    "employeeId": "110200305",
    "lecturerId": "110200305",
    "academicYear": "2025-2026",
    "status": "Active",
    "phone": "+91 98450 30001",
    "office": "HOD Cabin, ISE Block, 2nd Floor",
    "researchInterests": "Data Mining, Information Security"
  },
  {
    "id": "user-hod-aiml",
    "name": "Dr. Shashidhara H.R",
    "designation": "Professor & HOD",
    "email": "shashidharahr@sjbit.edu.in",
    "role": "HOD",
    "departmentId": "dept-aiml-01",
    "departmentName": "Department of Artificial Intelligence & Machine Learning",
    "employeeId": "110400520",
    "lecturerId": "110400520",
    "academicYear": "2025-2026",
    "status": "Active",
    "phone": "+91 98450 50001",
    "office": "HOD Cabin, Tech Park, 4th Floor",
    "researchInterests": "Deep Learning, Computer Vision, Generative AI"
  },
  {
    "id": "user-faculty-01",
    "name": "Mr. Siva Rama Krishna",
    "email": "sivaramakrishna@sjbit.edu.in",
    "role": "FACULTY",
    "designation": "Asst. Professor",
    "department": "MCA",
    "phone": "+91 98450 11002",
    "employeeId": "122401198",
    "avatar": "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&q=80&w=200",
    "subjects": [
      "25MCA301",
      "25MCAE311"
    ],
    "departmentId": "dept-mca-01",
    "departmentName": "Department of Master of Computer Applications (MCA)",
    "lecturerId": "122401198",
    "academicYear": "2025-2026",
    "status": "Active",
    "office": "Faculty Cabin #201, MCA Block",
    "researchInterests": "Data Mining, Cloud Architectures, Enterprise Java",
    "bio": "Assistant Professor in MCA Department handling Data Mining & Warehousing and Cloud Essentials."
  },
  {
    "id": "user-faculty-02",
    "name": "Ms. Shwetha M",
    "email": "shwetham@sjbit.edu.in",
    "role": "FACULTY",
    "designation": "Asst. Professor",
    "department": "MCA",
    "phone": "+91 98450 11003",
    "employeeId": "121500410",
    "avatar": "https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&q=80&w=200",
    "subjects": [
      "25MCAE312"
    ],
    "departmentId": "dept-mca-01",
    "departmentName": "Department of Master of Computer Applications (MCA)",
    "lecturerId": "121500410",
    "academicYear": "2025-2026",
    "status": "Active",
    "office": "Faculty Cabin #202, MCA Block",
    "researchInterests": "Exploratory Data Analytics, Statistical Computing, Python",
    "bio": "Assistant Professor specializing in Exploratory Data Analytics and Business Intelligence."
  },
  {
    "id": "user-faculty-03",
    "name": "Mrs. Chaithra R.S",
    "email": "chaithrars@sjbit.edu.in",
    "role": "FACULTY",
    "designation": "Asst. Professor",
    "department": "MCA",
    "phone": "+91 98450 11004",
    "employeeId": "122301097",
    "avatar": "https://images.unsplash.com/photo-1580894732444-8ecded7900cd?auto=format&fit=crop&q=80&w=200",
    "subjects": [
      "25MCAE313"
    ],
    "departmentId": "dept-mca-01",
    "departmentName": "Department of Master of Computer Applications (MCA)",
    "lecturerId": "122301097",
    "academicYear": "2025-2026",
    "status": "Active",
    "office": "Faculty Cabin #203, MCA Block",
    "researchInterests": "Generative AI, Large Language Models, Prompt Engineering",
    "bio": "Assistant Professor focusing on Artificial Intelligence and Next-Gen Generative Technologies."
  },
  {
    "id": "user-faculty-04",
    "name": "Mrs. Swetha Shri. K",
    "email": "swethashrik@sjbit.edu.in",
    "role": "FACULTY",
    "designation": "Asst. Professor",
    "department": "MCA",
    "phone": "+91 98450 11005",
    "employeeId": "122401212",
    "avatar": "https://images.unsplash.com/photo-1544005313-94ddf0286df2?auto=format&fit=crop&q=80&w=200",
    "subjects": [
      "25MCAE321"
    ],
    "departmentId": "dept-mca-01",
    "departmentName": "Department of Master of Computer Applications (MCA)",
    "lecturerId": "122401212",
    "academicYear": "2025-2026",
    "status": "Active",
    "office": "Faculty Cabin #204, MCA Block",
    "researchInterests": "Network Security, Cryptographic Protocols, IPsec",
    "bio": "Assistant Professor guiding students through enterprise network security and intrusion analysis."
  },
  {
    "id": "user-faculty-05",
    "name": "Mrs. Pavithra T.S",
    "email": "pavithrats@sjbit.edu.in",
    "role": "FACULTY",
    "designation": "Asst. Professor",
    "department": "MCA",
    "phone": "+91 98450 11006",
    "employeeId": "122501235",
    "avatar": "https://images.unsplash.com/photo-1548142813-c348350df52b?auto=format&fit=crop&q=80&w=200",
    "subjects": [
      "25MCAE322"
    ],
    "departmentId": "dept-mca-01",
    "departmentName": "Department of Master of Computer Applications (MCA)",
    "lecturerId": "122501235",
    "academicYear": "2025-2026",
    "status": "Active",
    "office": "Faculty Cabin #205, MCA Block",
    "researchInterests": "Cyber Security, Ethical Hacking, Digital Forensics",
    "bio": "Assistant Professor in Cyber Security specialization focusing on offensive and defensive security."
  },
  {
    "id": "user-faculty-06",
    "name": "Ms. Nandini B",
    "email": "nandinib@sjbit.edu.in",
    "role": "FACULTY",
    "designation": "Asst. Professor",
    "department": "MCA",
    "phone": "+91 98450 11007",
    "employeeId": "122501231",
    "avatar": "https://images.unsplash.com/photo-1567532939604-b6b5b0db2604?auto=format&fit=crop&q=80&w=200",
    "subjects": [
      "25MCAE323"
    ],
    "departmentId": "dept-mca-01",
    "departmentName": "Department of Master of Computer Applications (MCA)",
    "lecturerId": "122501231",
    "academicYear": "2025-2026",
    "status": "Active",
    "office": "Faculty Cabin #206, MCA Block",
    "researchInterests": "Blockchain Technology, Smart Contracts, Consensus Algorithms",
    "bio": "Assistant Professor handling Blockchain Engineering, EVM, and Decentralized Ledgers."
  },
  {
    "id": "user-faculty-07",
    "name": "Mrs. Nandihalli Kavrei",
    "email": "nandihallikaveri@sjbit.edu.in",
    "role": "FACULTY",
    "designation": "Asst. Professor",
    "department": "MCA",
    "phone": "+91 98450 11008",
    "employeeId": "122601287",
    "avatar": "https://images.unsplash.com/photo-1573497019940-1c28c88b4f3e?auto=format&fit=crop&q=80&w=200",
    "subjects": [
      "25MCA301"
    ],
    "departmentId": "dept-mca-01",
    "departmentName": "Department of Master of Computer Applications (MCA)",
    "lecturerId": "122601287",
    "academicYear": "2025-2026",
    "status": "Active",
    "office": "Faculty Cabin #207, MCA Block",
    "researchInterests": "Cloud Systems, Microservices, Distributed Systems",
    "bio": "Assistant Professor co-mentoring Cloud Essentials and scalable infrastructure."
  },
  {
    "id": "user-student-01",
    "name": "Puneeth N",
    "usn": "1JB25MC038",
    "email": "puneeth.n@college.edu",
    "role": "STUDENT",
    "departmentId": "dept-mca-01",
    "departmentName": "Department of Master of Computer Applications (MCA)",
    "department": "MCA",
    "program": "MCA",
    "semester": 3,
    "specialization": "AI & ML",
    "academicYear": "2025-2026",
    "admissionYear": "2025",
    "status": "Active",
    "password": "password123",
    "phone": "+91 98450 88990"
  },
  {
    "id": "user-student-02",
    "name": "Revanth R",
    "usn": "1JB25MC039",
    "email": "revanth.r@college.edu",
    "role": "STUDENT",
    "departmentId": "dept-mca-01",
    "departmentName": "Department of Master of Computer Applications (MCA)",
    "department": "MCA",
    "program": "MCA",
    "semester": 3,
    "specialization": "AI & ML",
    "academicYear": "2025-2026",
    "admissionYear": "2025",
    "status": "Active",
    "password": "password123",
    "phone": "+91 98450 88991"
  },
  {
    "id": "user-student-03",
    "name": "Pruthvi",
    "usn": "1JB25MC037",
    "email": "pruthvi@college.edu",
    "role": "STUDENT",
    "departmentId": "dept-mca-01",
    "departmentName": "Department of Master of Computer Applications (MCA)",
    "department": "MCA",
    "program": "MCA",
    "semester": 3,
    "specialization": "AI & ML",
    "academicYear": "2025-2026",
    "admissionYear": "2025",
    "status": "Active",
    "password": "password123",
    "phone": "+91 98450 88992"
  },
  {
    "id": "user-student-04",
    "name": "Roshan Martien",
    "usn": "1JB25MC042",
    "email": "roshan.martien@college.edu",
    "role": "STUDENT",
    "departmentId": "dept-mca-01",
    "departmentName": "Department of Master of Computer Applications (MCA)",
    "department": "MCA",
    "program": "MCA",
    "semester": 3,
    "specialization": "Cyber Security",
    "academicYear": "2025-2026",
    "admissionYear": "2025",
    "status": "Active",
    "password": "password123",
    "phone": "+91 98450 88993"
  },
  {
    "id": "user-student-05",
    "name": "Vishnu",
    "usn": "1JB25MC054",
    "email": "vishnu@college.edu",
    "role": "STUDENT",
    "departmentId": "dept-mca-01",
    "departmentName": "Department of Master of Computer Applications (MCA)",
    "department": "MCA",
    "program": "MCA",
    "semester": 3,
    "specialization": "Cyber Security",
    "academicYear": "2025-2026",
    "admissionYear": "2025",
    "status": "Active",
    "password": "password123",
    "phone": "+91 98450 88994"
  },
  {
    "id": "user-student-06",
    "name": "Chandana",
    "usn": "1JB25MC012",
    "email": "chandana@college.edu",
    "role": "STUDENT",
    "departmentId": "dept-mca-01",
    "departmentName": "Department of Master of Computer Applications (MCA)",
    "department": "MCA",
    "program": "MCA",
    "semester": 3,
    "specialization": "Cyber Security",
    "academicYear": "2025-2026",
    "admissionYear": "2025",
    "status": "Active",
    "password": "password123",
    "phone": "+91 98450 88995"
  }
];

export const INITIAL_SUBJECTS: Subject[] = [
  {
    "id": "subj-25mca301",
    "code": "25MCA301",
    "name": "Cloud Essentials",
    "program": "MCA",
    "departmentId": "dept-mca-01",
    "departmentName": "Department of Master of Computer Applications (MCA)",
    "specialization": "Common",
    "subjectType": "COMMON",
    "category": "Essential / Common",
    "semester": 3,
    "academicYear": "2025-2026",
    "credits": 4,
    "assignedFacultyId": "user-faculty-01",
    "assignedFacultyName": "Mr. Siva Rama Krishna",
    "assignedFacultyLecturerId": "122401198",
    "questionBankCount": 15,
    "syllabusPdfName": "25MCA301_Cloud_Essentials_Syllabus.pdf",
    "syllabusPdfUrl": "/syllabi/25MCA301_Cloud_Essentials.pdf",
    "syllabusUploadedAt": "2026-02-15T09:00:00Z",
    "rawPastedSyllabus": "Module 1: Introduction to Cloud Computing & Core Architectures\n- Evolution of Cloud Computing\n- NIST Characteristics\n- Service Models: IaaS, PaaS, SaaS\n- Deployment Models\n- Hypervisors\n- Containers (Docker)\n\nModule 2: Cloud Infrastructure & Virtualization Technologies\n- Compute instances (EC2, Azure VM)\n- Object Storage (S3, Blob)\n- Block vs File Storage\n- Virtual Private Cloud (VPC)\n- Subnets & Routing\n\nModule 3: Cloud Management, Orchestration & Serverless\n- Elastic Load Balancing\n- Auto-scaling groups\n- Kubernetes cluster architecture\n- Microservices\n- Serverless FaaS (AWS Lambda)\n\nModule 4: Cloud Security, Identity & Compliance\n- Shared Responsibility Model\n- IAM Policies & Roles\n- Key Management (KMS)\n- VPC Peering & Firewalls\n- CloudWatch & Audit Logging\n\nModule 5: Cloud Cost Optimization & Multi-Cloud Architectures\n- FinOps Principles\n- Terraform & Infrastructure as Code\n- Disaster Recovery (RTO, RPO)\n- Multi-cloud architectures",
    "modules": [
      {
        "moduleNumber": 1,
        "title": "Introduction to Cloud Computing & Core Architectures",
        "plannedHours": 10,
        "officialTopics": [
          "Evolution of Cloud Computing",
          "NIST Characteristics",
          "Service Models: IaaS, PaaS, SaaS",
          "Deployment Models",
          "Hypervisors",
          "Containers (Docker)"
        ],
        "courseOutcomes": [
          {
            "code": "CO1",
            "moduleId": 1,
            "description": "Attain proficiency in Introduction to Cloud Computing & Core Architectures",
            "rbtLevel": "Understand"
          }
        ]
      },
      {
        "moduleNumber": 2,
        "title": "Cloud Infrastructure & Virtualization Technologies",
        "plannedHours": 10,
        "officialTopics": [
          "Compute instances (EC2, Azure VM)",
          "Object Storage (S3, Blob)",
          "Block vs File Storage",
          "Virtual Private Cloud (VPC)",
          "Subnets & Routing"
        ],
        "courseOutcomes": [
          {
            "code": "CO2",
            "moduleId": 2,
            "description": "Attain proficiency in Cloud Infrastructure & Virtualization Technologies",
            "rbtLevel": "Understand"
          }
        ]
      },
      {
        "moduleNumber": 3,
        "title": "Cloud Management, Orchestration & Serverless",
        "plannedHours": 10,
        "officialTopics": [
          "Elastic Load Balancing",
          "Auto-scaling groups",
          "Kubernetes cluster architecture",
          "Microservices",
          "Serverless FaaS (AWS Lambda)"
        ],
        "courseOutcomes": [
          {
            "code": "CO3",
            "moduleId": 3,
            "description": "Attain proficiency in Cloud Management, Orchestration & Serverless",
            "rbtLevel": "Analyze"
          }
        ]
      },
      {
        "moduleNumber": 4,
        "title": "Cloud Security, Identity & Compliance",
        "plannedHours": 10,
        "officialTopics": [
          "Shared Responsibility Model",
          "IAM Policies & Roles",
          "Key Management (KMS)",
          "VPC Peering & Firewalls",
          "CloudWatch & Audit Logging"
        ],
        "courseOutcomes": [
          {
            "code": "CO4",
            "moduleId": 4,
            "description": "Attain proficiency in Cloud Security, Identity & Compliance",
            "rbtLevel": "Analyze"
          }
        ]
      },
      {
        "moduleNumber": 5,
        "title": "Cloud Cost Optimization & Multi-Cloud Architectures",
        "plannedHours": 10,
        "officialTopics": [
          "FinOps Principles",
          "Terraform & Infrastructure as Code",
          "Disaster Recovery (RTO, RPO)",
          "Multi-cloud architectures"
        ],
        "courseOutcomes": [
          {
            "code": "CO4",
            "moduleId": 5,
            "description": "Synthesize cloud security controls, FinOps, IaC, and multi-cloud architectures.",
            "rbtLevel": "Analyze"
          }
        ]
      }
    ],
    "courseOutcomes": [
      {
        "code": "CO1",
        "moduleId": 1,
        "description": "Understand foundational cloud concepts and service architectures.",
        "rbtLevel": "Understand"
      },
      {
        "code": "CO2",
        "moduleId": 2,
        "description": "Deploy compute, storage, and networking resources in cloud platforms.",
        "rbtLevel": "Apply"
      },
      {
        "code": "CO3",
        "moduleId": 3,
        "description": "Configure automated scaling and Kubernetes container orchestration.",
        "rbtLevel": "Apply"
      },
      {
        "code": "CO4",
        "moduleId": 4,
        "description": "Implement cloud security postures, Infrastructure as Code (IaC), and multi-cloud architectures.",
        "rbtLevel": "Analyze"
      }
    ]
  },
  {
    "id": "subj-25mcae311",
    "code": "25MCAE311",
    "name": "Data Mining & Warehousing",
    "program": "MCA",
    "departmentId": "dept-mca-01",
    "departmentName": "Department of Master of Computer Applications (MCA)",
    "specialization": "AI & ML",
    "subjectType": "SPECIALIZATION",
    "category": "Specialization-Specific",
    "semester": 3,
    "academicYear": "2025-2026",
    "credits": 3,
    "assignedFacultyId": "user-faculty-01",
    "assignedFacultyName": "Mr. Siva Rama Krishna",
    "assignedFacultyLecturerId": "122401198",
    "questionBankCount": 40,
    "syllabusPdfName": "25MCAE311_Data_Mining_Warehousing_Syllabus.pdf",
    "syllabusPdfUrl": "/syllabi/25MCAE311_Data_Mining_Warehousing.pdf",
    "syllabusUploadedAt": "2026-02-15T09:00:00Z",
    "rawPastedSyllabus": "Module 1: Introduction to Data Mining & Data Preprocessing\n- KDD Process & Architecture\n- Data Cleaning Techniques\n- Data Integration & Redundancy Analysis\n- Data Transformation (Normalization, Aggregation)\n- Data Reduction: PCA & Wavelet Transforms\n- Data Discretization and Concept Hierarchy\n\nModule 2: Data Warehousing & OLAP Technology\n- Data Warehouse Architecture (Tiered)\n- Star, Snowflake and Fact Constellation Schemas\n- Fact and Dimension Tables\n- MOLAP, ROLAP, HOLAP Comparison\n- OLAP Operations (Slice, Dice, Drill-down, Roll-up)\n- ETL Extraction, Transformation & Loading Pipelines\n\nModule 3: Association Rule Mining & Frequent Pattern Analysis\n- Market Basket Analysis Formulation\n- Apriori Algorithm and Apriori Property\n- Generating Association Rules\n- FP-Growth Algorithm & FP-Tree Construction\n- Mining Multilevel Association Rules\n- Correlation Measures (Lift, Chi-Square)\n\nModule 4: Classification & Prediction Algorithms\n- Decision Tree Induction Process\n- Entropy, Information Gain and Gini Index\n- Handling Overfitting: Tree Pruning\n- Bayes Theorem and Naive Bayes Classifier\n- k-Nearest Neighbors (k-NN) Classification\n- Confusion Matrix and Model Performance Metrics\n\nModule 5: Cluster Analysis & Advanced Data Mining Applications\n- Types of Data in Cluster Analysis\n- k-Means Algorithm and Distance Metrics\n- k-Medoids (PAM) Algorithm\n- Hierarchical Agglomerative & Divisive Clustering\n- DBSCAN Density-Based Spatial Clustering\n- Outlier Detection and Modern Mining Trends",
    "modules": [
      {
        "moduleNumber": 1,
        "title": "Introduction to Data Mining & Data Preprocessing",
        "plannedHours": 8,
        "officialTopics": [
          "KDD Process & Architecture",
          "Data Cleaning Techniques",
          "Data Integration & Redundancy Analysis",
          "Data Transformation (Normalization, Aggregation)",
          "Data Reduction: PCA & Wavelet Transforms",
          "Data Discretization and Concept Hierarchy"
        ],
        "courseOutcomes": [
          {
            "code": "CO1",
            "moduleId": 1,
            "description": "Attain proficiency in Introduction to Data Mining & Data Preprocessing",
            "rbtLevel": "Understand"
          }
        ]
      },
      {
        "moduleNumber": 2,
        "title": "Data Warehousing & OLAP Technology",
        "plannedHours": 8,
        "officialTopics": [
          "Data Warehouse Architecture (Tiered)",
          "Star, Snowflake and Fact Constellation Schemas",
          "Fact and Dimension Tables",
          "MOLAP, ROLAP, HOLAP Comparison",
          "OLAP Operations (Slice, Dice, Drill-down, Roll-up)",
          "ETL Extraction, Transformation & Loading Pipelines"
        ],
        "courseOutcomes": [
          {
            "code": "CO2",
            "moduleId": 2,
            "description": "Attain proficiency in Data Warehousing & OLAP Technology",
            "rbtLevel": "Understand"
          }
        ]
      },
      {
        "moduleNumber": 3,
        "title": "Association Rule Mining & Frequent Pattern Analysis",
        "plannedHours": 8,
        "officialTopics": [
          "Market Basket Analysis Formulation",
          "Apriori Algorithm and Apriori Property",
          "Generating Association Rules",
          "FP-Growth Algorithm & FP-Tree Construction",
          "Mining Multilevel Association Rules",
          "Correlation Measures (Lift, Chi-Square)"
        ],
        "courseOutcomes": [
          {
            "code": "CO3",
            "moduleId": 3,
            "description": "Attain proficiency in Association Rule Mining & Frequent Pattern Analysis",
            "rbtLevel": "Analyze"
          }
        ]
      },
      {
        "moduleNumber": 4,
        "title": "Classification & Prediction Algorithms",
        "plannedHours": 8,
        "officialTopics": [
          "Decision Tree Induction Process",
          "Entropy, Information Gain and Gini Index",
          "Handling Overfitting: Tree Pruning",
          "Bayes Theorem and Naive Bayes Classifier",
          "k-Nearest Neighbors (k-NN) Classification",
          "Confusion Matrix and Model Performance Metrics"
        ],
        "courseOutcomes": [
          {
            "code": "CO4",
            "moduleId": 4,
            "description": "Attain proficiency in Classification & Prediction Algorithms",
            "rbtLevel": "Analyze"
          }
        ]
      },
      {
        "moduleNumber": 5,
        "title": "Cluster Analysis & Advanced Data Mining Applications",
        "plannedHours": 8,
        "officialTopics": [
          "Types of Data in Cluster Analysis",
          "k-Means Algorithm and Distance Metrics",
          "k-Medoids (PAM) Algorithm",
          "Hierarchical Agglomerative & Divisive Clustering",
          "DBSCAN Density-Based Spatial Clustering",
          "Outlier Detection and Modern Mining Trends"
        ],
        "courseOutcomes": [
          {
            "code": "CO4",
            "moduleId": 5,
            "description": "Execute clustering models and outlier detection for pattern extraction",
            "rbtLevel": "Analyze"
          }
        ]
      }
    ],
    "courseOutcomes": [
      {
        "code": "CO1",
        "moduleId": 1,
        "description": "Formulate preprocessing pipelines to clean, transform, and reduce raw multidimensional datasets.",
        "rbtLevel": "Understand"
      },
      {
        "code": "CO2",
        "moduleId": 2,
        "description": "Design dimensional data models, star schemas, and OLAP cubes for enterprise data warehousing.",
        "rbtLevel": "Apply"
      },
      {
        "code": "CO3",
        "moduleId": 3,
        "description": "Apply Apriori, FP-Growth, and frequent pattern mining techniques to discover enterprise association rules.",
        "rbtLevel": "Apply"
      },
      {
        "code": "CO4",
        "moduleId": 4,
        "description": "Implement and evaluate classification, clustering, and outlier detection models for predictive and pattern analytics.",
        "rbtLevel": "Analyze"
      }
    ]
  },
  {
    "id": "subj-25mcae312",
    "code": "25MCAE312",
    "name": "Exploratory Data Analytics",
    "program": "MCA",
    "departmentId": "dept-mca-01",
    "departmentName": "Department of Master of Computer Applications (MCA)",
    "specialization": "AI & ML",
    "subjectType": "SPECIALIZATION",
    "category": "Specialization-Specific",
    "semester": 3,
    "academicYear": "2025-2026",
    "credits": 3,
    "assignedFacultyId": "user-faculty-02",
    "assignedFacultyName": "Ms. Shwetha M",
    "assignedFacultyLecturerId": "121500410",
    "questionBankCount": 8,
    "syllabusPdfName": "25MCAE312_EDA_Syllabus.pdf",
    "syllabusPdfUrl": "/syllabi/25MCAE312_EDA.pdf",
    "syllabusUploadedAt": "2026-02-15T09:00:00Z",
    "rawPastedSyllabus": "Module 1: Fundamentals of EDA & Statistical Summaries\n- Descriptive Statistics\n- Measures of Dispersion\n- Skewness & Kurtosis\n\nModule 2: Data Visualization & Graphical Techniques\n- Boxplot & Outliers\n- Histograms & KDE\n- Correlation Heatmaps\n\nModule 3: Data Cleaning, Imputation & Feature Engineering\n- Missing Value Analysis\n- Imputation Strategies\n- Feature Scaling & Encoding\n\nModule 4: Time Series & Dimensionality Analysis\n- Time Series Decomposition\n- PCA Dimensionality Visualization\n- t-SNE Embeddings\n\nModule 5: Hypothesis Testing & Actionable Insights\n- Null & Alternative Hypotheses\n- t-Tests & ANOVA\n- Chi-Square Test",
    "modules": [
      {
        "moduleNumber": 1,
        "title": "Fundamentals of EDA & Statistical Summaries",
        "plannedHours": 8,
        "officialTopics": [
          "Descriptive Statistics",
          "Measures of Dispersion",
          "Skewness & Kurtosis"
        ],
        "courseOutcomes": [
          {
            "code": "CO1",
            "moduleId": 1,
            "description": "Attain proficiency in Fundamentals of EDA & Statistical Summaries",
            "rbtLevel": "Understand"
          }
        ]
      },
      {
        "moduleNumber": 2,
        "title": "Data Visualization & Graphical Techniques",
        "plannedHours": 8,
        "officialTopics": [
          "Boxplot & Outliers",
          "Histograms & KDE",
          "Correlation Heatmaps"
        ],
        "courseOutcomes": [
          {
            "code": "CO2",
            "moduleId": 2,
            "description": "Attain proficiency in Data Visualization & Graphical Techniques",
            "rbtLevel": "Understand"
          }
        ]
      },
      {
        "moduleNumber": 3,
        "title": "Data Cleaning, Imputation & Feature Engineering",
        "plannedHours": 8,
        "officialTopics": [
          "Missing Value Analysis",
          "Imputation Strategies",
          "Feature Scaling & Encoding"
        ],
        "courseOutcomes": [
          {
            "code": "CO3",
            "moduleId": 3,
            "description": "Attain proficiency in Data Cleaning, Imputation & Feature Engineering",
            "rbtLevel": "Analyze"
          }
        ]
      },
      {
        "moduleNumber": 4,
        "title": "Time Series & Dimensionality Analysis",
        "plannedHours": 8,
        "officialTopics": [
          "Time Series Decomposition",
          "PCA Dimensionality Visualization",
          "t-SNE Embeddings"
        ],
        "courseOutcomes": [
          {
            "code": "CO4",
            "moduleId": 4,
            "description": "Attain proficiency in Time Series & Dimensionality Analysis",
            "rbtLevel": "Analyze"
          }
        ]
      },
      {
        "moduleNumber": 5,
        "title": "Hypothesis Testing & Actionable Insights",
        "plannedHours": 8,
        "officialTopics": [
          "Null & Alternative Hypotheses",
          "t-Tests & ANOVA",
          "Chi-Square Test"
        ],
        "courseOutcomes": [
          {
            "code": "CO4",
            "moduleId": 5,
            "description": "Attain proficiency in Hypothesis Testing & Actionable Insights",
            "rbtLevel": "Analyze"
          }
        ]
      }
    ]
  },
  {
    "id": "subj-25mcae313",
    "code": "25MCAE313",
    "name": "Introduction to GenAI",
    "program": "MCA",
    "departmentId": "dept-mca-01",
    "departmentName": "Department of Master of Computer Applications (MCA)",
    "specialization": "AI & ML",
    "subjectType": "SPECIALIZATION",
    "category": "Specialization-Specific",
    "semester": 3,
    "academicYear": "2025-2026",
    "credits": 3,
    "assignedFacultyId": "user-faculty-03",
    "assignedFacultyName": "Mrs. Chaithra R.S",
    "assignedFacultyLecturerId": "122301097",
    "questionBankCount": 8,
    "syllabusPdfName": "25MCAE313_GenAI_Syllabus.pdf",
    "syllabusPdfUrl": "/syllabi/25MCAE313_GenAI.pdf",
    "syllabusUploadedAt": "2026-02-15T09:00:00Z",
    "rawPastedSyllabus": "Module 1: Foundations of Generative AI & Deep Learning\n- Generative vs Discriminative Models\n- Autoencoders & Latent Space\n- GANs\n\nModule 2: Transformer Architecture & Attention Mechanisms\n- Self-Attention Mechanics\n- Multi-Head Attention\n- Positional Encodings\n- GPT Decoders\n\nModule 3: Large Language Models (LLMs) & Pretraining\n- Tokenization (BPE)\n- Pretraining & Instruction Tuning\n- RLHF\n\nModule 4: Prompt Engineering & Retrieval-Augmented Generation (RAG)\n- Few-Shot & CoT\n- Vector Databases\n- RAG Pipelines\n\nModule 5: Multimodal GenAI, Ethics & Governance\n- Diffusion Models\n- AI Safety & Guardrails",
    "modules": [
      {
        "moduleNumber": 1,
        "title": "Foundations of Generative AI & Deep Learning",
        "plannedHours": 8,
        "officialTopics": [
          "Generative vs Discriminative Models",
          "Autoencoders & Latent Space",
          "GANs"
        ],
        "courseOutcomes": [
          {
            "code": "CO1",
            "moduleId": 1,
            "description": "Attain proficiency in Foundations of Generative AI & Deep Learning",
            "rbtLevel": "Understand"
          }
        ]
      },
      {
        "moduleNumber": 2,
        "title": "Transformer Architecture & Attention Mechanisms",
        "plannedHours": 8,
        "officialTopics": [
          "Self-Attention Mechanics",
          "Multi-Head Attention",
          "Positional Encodings",
          "GPT Decoders"
        ],
        "courseOutcomes": [
          {
            "code": "CO2",
            "moduleId": 2,
            "description": "Attain proficiency in Transformer Architecture & Attention Mechanisms",
            "rbtLevel": "Understand"
          }
        ]
      },
      {
        "moduleNumber": 3,
        "title": "Large Language Models (LLMs) & Pretraining",
        "plannedHours": 8,
        "officialTopics": [
          "Tokenization (BPE)",
          "Pretraining & Instruction Tuning",
          "RLHF"
        ],
        "courseOutcomes": [
          {
            "code": "CO3",
            "moduleId": 3,
            "description": "Attain proficiency in Large Language Models (LLMs) & Pretraining",
            "rbtLevel": "Analyze"
          }
        ]
      },
      {
        "moduleNumber": 4,
        "title": "Prompt Engineering & Retrieval-Augmented Generation (RAG)",
        "plannedHours": 8,
        "officialTopics": [
          "Few-Shot & CoT",
          "Vector Databases",
          "RAG Pipelines"
        ],
        "courseOutcomes": [
          {
            "code": "CO4",
            "moduleId": 4,
            "description": "Attain proficiency in Prompt Engineering & Retrieval-Augmented Generation (RAG)",
            "rbtLevel": "Analyze"
          }
        ]
      },
      {
        "moduleNumber": 5,
        "title": "Multimodal GenAI, Ethics & Governance",
        "plannedHours": 8,
        "officialTopics": [
          "Diffusion Models",
          "AI Safety & Guardrails"
        ],
        "courseOutcomes": [
          {
            "code": "CO4",
            "moduleId": 5,
            "description": "Attain proficiency in Multimodal GenAI, Ethics & Governance",
            "rbtLevel": "Analyze"
          }
        ]
      }
    ]
  },
  {
    "id": "subj-25mcae321",
    "code": "25MCAE321",
    "name": "Network Security",
    "program": "MCA",
    "departmentId": "dept-mca-01",
    "departmentName": "Department of Master of Computer Applications (MCA)",
    "specialization": "Cyber Security",
    "subjectType": "SPECIALIZATION",
    "category": "Specialization-Specific",
    "semester": 3,
    "academicYear": "2025-2026",
    "credits": 3,
    "assignedFacultyId": "user-faculty-04",
    "assignedFacultyName": "Mrs. Swetha Shri. K",
    "assignedFacultyLecturerId": "122401212",
    "questionBankCount": 8,
    "syllabusPdfName": "25MCAE321_Network_Security_Syllabus.pdf",
    "syllabusPdfUrl": "/syllabi/25MCAE321_Network_Security.pdf",
    "syllabusUploadedAt": "2026-02-15T09:00:00Z",
    "rawPastedSyllabus": "Module 1: Security Principles & Classical Cryptography\n- CIA Triad\n- Symmetric Ciphers (AES)\n- Block Cipher Modes (CBC, GCM)\n\nModule 2: Public Key Cryptography & Key Management\n- RSA Mathematics\n- Diffie-Hellman Key Exchange\n- Digital Signatures & PKI\n\nModule 3: Network Protocols Security (IPsec & TLS)\n- IPsec Architecture (AH, ESP)\n- TLS 1.3 Handshake\n- HTTPS & DNSSEC\n\nModule 4: Firewalls, Intrusion Detection & Prevention (IDS/IPS)\n- Stateful Inspection vs Packet Filtering\n- Snort Rule Formulation\n- Honeypots\n\nModule 5: Wireless Security & Zero Trust Network Access\n- WPA2/WPA3 Protocols\n- 802.1X Authentication\n- Zero Trust Architecture",
    "modules": [
      {
        "moduleNumber": 1,
        "title": "Security Principles & Classical Cryptography",
        "plannedHours": 8,
        "officialTopics": [
          "CIA Triad",
          "Symmetric Ciphers (AES)",
          "Block Cipher Modes (CBC, GCM)"
        ],
        "courseOutcomes": [
          {
            "code": "CO1",
            "moduleId": 1,
            "description": "Attain proficiency in Security Principles & Classical Cryptography",
            "rbtLevel": "Understand"
          }
        ]
      },
      {
        "moduleNumber": 2,
        "title": "Public Key Cryptography & Key Management",
        "plannedHours": 8,
        "officialTopics": [
          "RSA Mathematics",
          "Diffie-Hellman Key Exchange",
          "Digital Signatures & PKI"
        ],
        "courseOutcomes": [
          {
            "code": "CO2",
            "moduleId": 2,
            "description": "Attain proficiency in Public Key Cryptography & Key Management",
            "rbtLevel": "Understand"
          }
        ]
      },
      {
        "moduleNumber": 3,
        "title": "Network Protocols Security (IPsec & TLS)",
        "plannedHours": 8,
        "officialTopics": [
          "IPsec Architecture (AH, ESP)",
          "TLS 1.3 Handshake",
          "HTTPS & DNSSEC"
        ],
        "courseOutcomes": [
          {
            "code": "CO3",
            "moduleId": 3,
            "description": "Attain proficiency in Network Protocols Security (IPsec & TLS)",
            "rbtLevel": "Analyze"
          }
        ]
      },
      {
        "moduleNumber": 4,
        "title": "Firewalls, Intrusion Detection & Prevention (IDS/IPS)",
        "plannedHours": 8,
        "officialTopics": [
          "Stateful Inspection vs Packet Filtering",
          "Snort Rule Formulation",
          "Honeypots"
        ],
        "courseOutcomes": [
          {
            "code": "CO4",
            "moduleId": 4,
            "description": "Attain proficiency in Firewalls, Intrusion Detection & Prevention (IDS/IPS)",
            "rbtLevel": "Analyze"
          }
        ]
      },
      {
        "moduleNumber": 5,
        "title": "Wireless Security & Zero Trust Network Access",
        "plannedHours": 8,
        "officialTopics": [
          "WPA2/WPA3 Protocols",
          "802.1X Authentication",
          "Zero Trust Architecture"
        ],
        "courseOutcomes": [
          {
            "code": "CO4",
            "moduleId": 5,
            "description": "Attain proficiency in Wireless Security & Zero Trust Network Access",
            "rbtLevel": "Analyze"
          }
        ]
      }
    ]
  },
  {
    "id": "subj-25mcae322",
    "code": "25MCAE322",
    "name": "Cyber Security",
    "program": "MCA",
    "departmentId": "dept-mca-01",
    "departmentName": "Department of Master of Computer Applications (MCA)",
    "specialization": "Cyber Security",
    "subjectType": "SPECIALIZATION",
    "category": "Specialization-Specific",
    "semester": 3,
    "academicYear": "2025-2026",
    "credits": 3,
    "assignedFacultyId": "user-faculty-05",
    "assignedFacultyName": "Mrs. Pavithra T.S",
    "assignedFacultyLecturerId": "122501235",
    "questionBankCount": 8,
    "syllabusPdfName": "25MCAE322_Cyber_Security_Syllabus.pdf",
    "syllabusPdfUrl": "/syllabi/25MCAE322_Cyber_Security.pdf",
    "syllabusUploadedAt": "2026-02-15T09:00:00Z",
    "rawPastedSyllabus": "Module 1: Cyber Threat Landscape & Cyber Kill Chain\n- Threat Actors & APTs\n- Cyber Kill Chain Stages\n- MITRE ATT&CK Matrix\n\nModule 2: Web Application Vulnerabilities (OWASP Top 10)\n- SQL Injection\n- Cross-Site Scripting (XSS)\n- SSRF & Broken Access Control\n\nModule 3: Malware Analysis & Endpoint Protection\n- Static vs Dynamic Analysis\n- Sandboxes\n- EDR Architecture\n\nModule 4: Incident Response & Digital Forensics\n- NIST Incident Response Lifecycle\n- Order of Volatility & Live Memory Capture\n- Chain of Custody\n\nModule 5: Security Governance, Risk & Compliance (GRC)\n- ISO 27001 Standard\n- NIST Cybersecurity Framework (CSF)\n- Penetration Testing Phases",
    "modules": [
      {
        "moduleNumber": 1,
        "title": "Cyber Threat Landscape & Cyber Kill Chain",
        "plannedHours": 8,
        "officialTopics": [
          "Threat Actors & APTs",
          "Cyber Kill Chain Stages",
          "MITRE ATT&CK Matrix"
        ],
        "courseOutcomes": [
          {
            "code": "CO1",
            "moduleId": 1,
            "description": "Attain proficiency in Cyber Threat Landscape & Cyber Kill Chain",
            "rbtLevel": "Understand"
          }
        ]
      },
      {
        "moduleNumber": 2,
        "title": "Web Application Vulnerabilities (OWASP Top 10)",
        "plannedHours": 8,
        "officialTopics": [
          "SQL Injection",
          "Cross-Site Scripting (XSS)",
          "SSRF & Broken Access Control"
        ],
        "courseOutcomes": [
          {
            "code": "CO2",
            "moduleId": 2,
            "description": "Attain proficiency in Web Application Vulnerabilities (OWASP Top 10)",
            "rbtLevel": "Understand"
          }
        ]
      },
      {
        "moduleNumber": 3,
        "title": "Malware Analysis & Endpoint Protection",
        "plannedHours": 8,
        "officialTopics": [
          "Static vs Dynamic Analysis",
          "Sandboxes",
          "EDR Architecture"
        ],
        "courseOutcomes": [
          {
            "code": "CO3",
            "moduleId": 3,
            "description": "Attain proficiency in Malware Analysis & Endpoint Protection",
            "rbtLevel": "Analyze"
          }
        ]
      },
      {
        "moduleNumber": 4,
        "title": "Incident Response & Digital Forensics",
        "plannedHours": 8,
        "officialTopics": [
          "NIST Incident Response Lifecycle",
          "Order of Volatility & Live Memory Capture",
          "Chain of Custody"
        ],
        "courseOutcomes": [
          {
            "code": "CO4",
            "moduleId": 4,
            "description": "Attain proficiency in Incident Response & Digital Forensics",
            "rbtLevel": "Analyze"
          }
        ]
      },
      {
        "moduleNumber": 5,
        "title": "Security Governance, Risk & Compliance (GRC)",
        "plannedHours": 8,
        "officialTopics": [
          "ISO 27001 Standard",
          "NIST Cybersecurity Framework (CSF)",
          "Penetration Testing Phases"
        ],
        "courseOutcomes": [
          {
            "code": "CO4",
            "moduleId": 5,
            "description": "Attain proficiency in Security Governance, Risk & Compliance (GRC)",
            "rbtLevel": "Analyze"
          }
        ]
      }
    ]
  },
  {
    "id": "subj-25mcae323",
    "code": "25MCAE323",
    "name": "Block Chain Technology",
    "program": "MCA",
    "departmentId": "dept-mca-01",
    "departmentName": "Department of Master of Computer Applications (MCA)",
    "specialization": "Cyber Security",
    "subjectType": "SPECIALIZATION",
    "category": "Specialization-Specific",
    "semester": 3,
    "academicYear": "2025-2026",
    "credits": 3,
    "assignedFacultyId": "user-faculty-06",
    "assignedFacultyName": "Ms. Nandini B",
    "assignedFacultyLecturerId": "122501231",
    "questionBankCount": 8,
    "syllabusPdfName": "25MCAE323_Block_Chain_Technology_Syllabus.pdf",
    "syllabusPdfUrl": "/syllabi/25MCAE323_Block_Chain_Technology.pdf",
    "syllabusUploadedAt": "2026-02-15T09:00:00Z",
    "rawPastedSyllabus": "Module 1: Distributed Systems & Blockchain Architecture\n- P2P Networks & Ledgers\n- Byzantine Fault Tolerance\n- Merkle Trees & Block Headers\n\nModule 2: Consensus Mechanisms in Blockchains\n- Proof of Work (PoW)\n- Proof of Stake (PoS)\n- PBFT & Sybil Attacks\n\nModule 3: Ethereum & Smart Contract Engineering\n- EVM Architecture & Gas\n- Solidity Syntax & Modifiers\n- ERC-20 & ERC-721\n\nModule 4: Smart Contract Security & Vulnerability Analysis\n- Reentrancy Attacks & Checks-Effects-Interactions\n- Front-Running & MEV\n- Auditing Tools (Slither)\n\nModule 5: Enterprise Blockchains & DApps\n- Hyperledger Fabric Architecture\n- Chaincode Development\n- Zero-Knowledge Proofs",
    "modules": [
      {
        "moduleNumber": 1,
        "title": "Distributed Systems & Blockchain Architecture",
        "plannedHours": 8,
        "officialTopics": [
          "P2P Networks & Ledgers",
          "Byzantine Fault Tolerance",
          "Merkle Trees & Block Headers"
        ],
        "courseOutcomes": [
          {
            "code": "CO1",
            "moduleId": 1,
            "description": "Attain proficiency in Distributed Systems & Blockchain Architecture",
            "rbtLevel": "Understand"
          }
        ]
      },
      {
        "moduleNumber": 2,
        "title": "Consensus Mechanisms in Blockchains",
        "plannedHours": 8,
        "officialTopics": [
          "Proof of Work (PoW)",
          "Proof of Stake (PoS)",
          "PBFT & Sybil Attacks"
        ],
        "courseOutcomes": [
          {
            "code": "CO2",
            "moduleId": 2,
            "description": "Attain proficiency in Consensus Mechanisms in Blockchains",
            "rbtLevel": "Understand"
          }
        ]
      },
      {
        "moduleNumber": 3,
        "title": "Ethereum & Smart Contract Engineering",
        "plannedHours": 8,
        "officialTopics": [
          "EVM Architecture & Gas",
          "Solidity Syntax & Modifiers",
          "ERC-20 & ERC-721"
        ],
        "courseOutcomes": [
          {
            "code": "CO3",
            "moduleId": 3,
            "description": "Attain proficiency in Ethereum & Smart Contract Engineering",
            "rbtLevel": "Analyze"
          }
        ]
      },
      {
        "moduleNumber": 4,
        "title": "Smart Contract Security & Vulnerability Analysis",
        "plannedHours": 8,
        "officialTopics": [
          "Reentrancy Attacks & Checks-Effects-Interactions",
          "Front-Running & MEV",
          "Auditing Tools (Slither)"
        ],
        "courseOutcomes": [
          {
            "code": "CO4",
            "moduleId": 4,
            "description": "Attain proficiency in Smart Contract Security & Vulnerability Analysis",
            "rbtLevel": "Analyze"
          }
        ]
      },
      {
        "moduleNumber": 5,
        "title": "Enterprise Blockchains & DApps",
        "plannedHours": 8,
        "officialTopics": [
          "Hyperledger Fabric Architecture",
          "Chaincode Development",
          "Zero-Knowledge Proofs"
        ],
        "courseOutcomes": [
          {
            "code": "CO4",
            "moduleId": 5,
            "description": "Attain proficiency in Enterprise Blockchains & DApps",
            "rbtLevel": "Analyze"
          }
        ]
      }
    ]
  }
];

export const INITIAL_FACULTY_ASSIGNMENTS: FacultyAssignment[] = [
  {
    "id": "fa-1",
    "facultyId": "user-faculty-01",
    "facultyName": "Mr. Siva Rama Krishna",
    "lecturerId": "122401198",
    "facultyLecturerId": "122401198",
    "subjectId": "subj-25mca301",
    "subjectCode": "25MCA301",
    "subjectName": "Cloud Essentials",
    "semester": 3,
    "academicYear": "2025-2026",
    "specialization": "Common",
    "assignedByHodId": "user-hod-01",
    "assignedByHOD": "Dr. Nagamani S",
    "assignedDate": "2026-02-15",
    "isActive": true
  },
  {
    "id": "fa-2",
    "facultyId": "user-faculty-01",
    "facultyName": "Mr. Siva Rama Krishna",
    "lecturerId": "122401198",
    "facultyLecturerId": "122401198",
    "subjectId": "subj-25mcae311",
    "subjectCode": "25MCAE311",
    "subjectName": "Data Mining & Warehousing",
    "semester": 3,
    "academicYear": "2025-2026",
    "specialization": "AI & ML",
    "assignedByHodId": "user-hod-01",
    "assignedByHOD": "Dr. Nagamani S",
    "assignedDate": "2026-02-15",
    "isActive": true
  },
  {
    "id": "fa-3",
    "facultyId": "user-faculty-02",
    "facultyName": "Ms. Shwetha M",
    "lecturerId": "121500410",
    "facultyLecturerId": "121500410",
    "subjectId": "subj-25mcae312",
    "subjectCode": "25MCAE312",
    "subjectName": "Exploratory Data Analytics",
    "semester": 3,
    "academicYear": "2025-2026",
    "specialization": "AI & ML",
    "assignedByHodId": "user-hod-01",
    "assignedByHOD": "Dr. Nagamani S",
    "assignedDate": "2026-02-15",
    "isActive": true
  },
  {
    "id": "fa-4",
    "facultyId": "user-faculty-03",
    "facultyName": "Mrs. Chaithra R.S",
    "lecturerId": "122301097",
    "facultyLecturerId": "122301097",
    "subjectId": "subj-25mcae313",
    "subjectCode": "25MCAE313",
    "subjectName": "Introduction to GenAI",
    "semester": 3,
    "academicYear": "2025-2026",
    "specialization": "AI & ML",
    "assignedByHodId": "user-hod-01",
    "assignedByHOD": "Dr. Nagamani S",
    "assignedDate": "2026-02-15",
    "isActive": true
  },
  {
    "id": "fa-5",
    "facultyId": "user-faculty-04",
    "facultyName": "Mrs. Swetha Shri. K",
    "lecturerId": "122401212",
    "facultyLecturerId": "122401212",
    "subjectId": "subj-25mcae321",
    "subjectCode": "25MCAE321",
    "subjectName": "Network Security",
    "semester": 3,
    "academicYear": "2025-2026",
    "specialization": "Cyber Security",
    "assignedByHodId": "user-hod-01",
    "assignedByHOD": "Dr. Nagamani S",
    "assignedDate": "2026-02-15",
    "isActive": true
  },
  {
    "id": "fa-6",
    "facultyId": "user-faculty-05",
    "facultyName": "Mrs. Pavithra T.S",
    "lecturerId": "122501235",
    "facultyLecturerId": "122501235",
    "subjectId": "subj-25mcae322",
    "subjectCode": "25MCAE322",
    "subjectName": "Cyber Security",
    "semester": 3,
    "academicYear": "2025-2026",
    "specialization": "Cyber Security",
    "assignedByHodId": "user-hod-01",
    "assignedByHOD": "Dr. Nagamani S",
    "assignedDate": "2026-02-15",
    "isActive": true
  },
  {
    "id": "fa-7",
    "facultyId": "user-faculty-06",
    "facultyName": "Ms. Nandini B",
    "lecturerId": "122501231",
    "facultyLecturerId": "122501231",
    "subjectId": "subj-25mcae323",
    "subjectCode": "25MCAE323",
    "subjectName": "Block Chain Technology",
    "semester": 3,
    "academicYear": "2025-2026",
    "specialization": "Cyber Security",
    "assignedByHodId": "user-hod-01",
    "assignedByHOD": "Dr. Nagamani S",
    "assignedDate": "2026-02-15",
    "isActive": true
  }
];

export const INITIAL_QUESTION_BANK: QuestionBankItem[] = [
  {
    "id": "qb-dm-1",
    "subjectId": "subj-25mcae311",
    "subjectCode": "25MCAE311",
    "subjectName": "Data Mining & Warehousing",
    "moduleId": 1,
    "topic": "KDD Process & Architecture",
    "questionText": "Illustrate the distinct phases of the Knowledge Discovery in Databases (KDD) process with a neat schematic diagram. Differentiate between data mining and KDD.",
    "marks": 10,
    "bloomsLevel": "L2 - Understand",
    "courseOutcome": "CO1",
    "difficulty": "Medium",
    "createdBy": "Mr. Siva Rama Krishna",
    "creatorLecturerId": "122401198",
    "createdAt": "2026-02-15",
    "solution": "KDD comprises: 1. Data Selection, 2. Preprocessing & Data Cleaning, 3. Transformation & Dimensionality Reduction, 4. Data Mining (extracting patterns), and 5. Evaluation and Interpretation. Data mining is the essential algorithmic phase within the broader end-to-end KDD discovery pipeline.",
    "usageCount": 0,
    "updatedAt": "2026-02-15"
  },
  {
    "id": "qb-dm-2",
    "subjectId": "subj-25mcae311",
    "subjectCode": "25MCAE311",
    "subjectName": "Data Mining & Warehousing",
    "moduleId": 1,
    "topic": "Data Cleaning Techniques",
    "questionText": "Explain various data smoothing techniques used in data cleaning: binning, regression, and clustering. What is the impact of noisy data on model accuracy?",
    "marks": 10,
    "bloomsLevel": "L2 - Understand",
    "courseOutcome": "CO1",
    "difficulty": "Easy",
    "createdBy": "Mr. Siva Rama Krishna",
    "creatorLecturerId": "122401198",
    "createdAt": "2026-02-15",
    "solution": "Data smoothing removes noise. Binning sorts continuous values and partitions into bins, smoothing by bin means, medians, or boundaries. Linear and polynomial regression fit mathematical equations to smoothen surfaces. Clustering groups outliers away from normal clusters.",
    "usageCount": 0,
    "updatedAt": "2026-02-15"
  },
  {
    "id": "qb-dm-3",
    "subjectId": "subj-25mcae311",
    "subjectCode": "25MCAE311",
    "subjectName": "Data Mining & Warehousing",
    "moduleId": 1,
    "topic": "Data Reduction: PCA & Wavelet Transforms",
    "questionText": "Describe the Principal Component Analysis (PCA) procedure for dimensionality reduction. How does PCA project multidimensional data onto orthogonal eigenvectors?",
    "marks": 5,
    "bloomsLevel": "L3 - Apply",
    "courseOutcome": "CO1",
    "difficulty": "Hard",
    "createdBy": "Mr. Siva Rama Krishna",
    "creatorLecturerId": "122401198",
    "createdAt": "2026-02-15",
    "solution": "Steps: 1. Normalize dataset, 2. Compute covariance matrix, 3. Calculate eigenvalues and eigenvectors, 4. Sort eigenvalues in descending order, 5. Select top k eigenvectors to construct projection matrix.",
    "usageCount": 0,
    "updatedAt": "2026-02-15"
  },
  {
    "id": "qb-dm-3b",
    "subjectId": "subj-25mcae311",
    "subjectCode": "25MCAE311",
    "subjectName": "Data Mining & Warehousing",
    "moduleId": 1,
    "topic": "Data Transformation (Normalization, Aggregation)",
    "questionText": "Differentiate min-max normalization, z-score normalization, and decimal scaling with appropriate mathematical equations and numerical examples.",
    "marks": 5,
    "bloomsLevel": "L2 - Understand",
    "courseOutcome": "CO1",
    "difficulty": "Medium",
    "createdBy": "Mr. Siva Rama Krishna",
    "creatorLecturerId": "122401198",
    "createdAt": "2026-02-15",
    "solution": "Min-Max: v' = ((v - min)/(max - min))*(new_max - new_min) + new_min. Z-score: v' = (v - mean)/std_dev. Decimal scaling: v' = v / 10^j where j is smallest integer such that max(|v'|) < 1.",
    "updatedAt": "2026-02-15",
    "usageCount": 0
  },
  {
    "id": "qb-dm-4",
    "subjectId": "subj-25mcae311",
    "subjectCode": "25MCAE311",
    "subjectName": "Data Mining & Warehousing",
    "moduleId": 2,
    "topic": "Star, Snowflake and Fact Constellation Schemas",
    "questionText": "Compare Star Schema, Snowflake Schema, and Fact Constellation Schema with diagrams and relational tables for an academic university data warehouse.",
    "marks": 10,
    "bloomsLevel": "L3 - Apply",
    "courseOutcome": "CO2",
    "difficulty": "Medium",
    "createdBy": "Mr. Siva Rama Krishna",
    "creatorLecturerId": "122401198",
    "createdAt": "2026-02-15",
    "solution": "Star Schema features a central fact table surrounded by denormalized dimension tables. Snowflake normalizes dimensions into hierarchies to reduce redundancy. Fact Constellation (Galaxy) contains multiple shared fact tables.",
    "usageCount": 0,
    "updatedAt": "2026-02-15"
  },
  {
    "id": "qb-dm-5",
    "subjectId": "subj-25mcae311",
    "subjectCode": "25MCAE311",
    "subjectName": "Data Mining & Warehousing",
    "moduleId": 2,
    "topic": "OLAP Operations (Slice, Dice, Drill-down, Roll-up)",
    "questionText": "Define OLAP. Illustrate the core OLAP operations: Roll-up, Drill-down, Slice, Dice, and Pivot using a 3D Sales cube (Product, Time, Location).",
    "marks": 10,
    "bloomsLevel": "L2 - Understand",
    "courseOutcome": "CO2",
    "difficulty": "Easy",
    "createdBy": "Mr. Siva Rama Krishna",
    "creatorLecturerId": "122401198",
    "createdAt": "2026-02-15",
    "solution": "Roll-up: climbing up concept hierarchy (day -> month). Drill-down: stepping down hierarchy (quarter -> month). Slice: selecting one dimension. Dice: sub-cube selection. Pivot: rotating axes for alternative views.",
    "usageCount": 0,
    "updatedAt": "2026-02-15"
  },
  {
    "id": "qb-dm-6",
    "subjectId": "subj-25mcae311",
    "subjectCode": "25MCAE311",
    "subjectName": "Data Mining & Warehousing",
    "moduleId": 2,
    "topic": "MOLAP, ROLAP, HOLAP Comparison",
    "questionText": "Contrast Relational OLAP (ROLAP), Multidimensional OLAP (MOLAP), and Hybrid OLAP (HOLAP) with respect to storage architecture, query performance, and scalability.",
    "marks": 5,
    "bloomsLevel": "L2 - Understand",
    "courseOutcome": "CO2",
    "difficulty": "Medium",
    "createdBy": "Mr. Siva Rama Krishna",
    "creatorLecturerId": "122401198",
    "createdAt": "2026-02-15",
    "solution": "ROLAP stores cubes in relational tables using extended SQL. MOLAP uses optimized sparse arrays for high-speed indexing. HOLAP combines detailed ROLAP storage with MOLAP pre-aggregated caches.",
    "usageCount": 0,
    "updatedAt": "2026-02-15"
  },
  {
    "id": "qb-dm-6b",
    "subjectId": "subj-25mcae311",
    "subjectCode": "25MCAE311",
    "subjectName": "Data Mining & Warehousing",
    "moduleId": 2,
    "topic": "ETL Extraction, Transformation & Loading Pipelines",
    "questionText": "Explain the architecture and data flow of an Enterprise ETL pipeline. What are change data capture (CDC) mechanisms?",
    "marks": 5,
    "bloomsLevel": "L3 - Apply",
    "courseOutcome": "CO2",
    "difficulty": "Medium",
    "createdBy": "Mr. Siva Rama Krishna",
    "creatorLecturerId": "122401198",
    "createdAt": "2026-02-15",
    "solution": "ETL extracts raw operational records, transforms by schema alignment, data cleansing and surrogate key assignment, then loads into staging tables before final data warehouse ingestion.",
    "updatedAt": "2026-02-15",
    "usageCount": 0
  },
  {
    "id": "qb-dm-7",
    "subjectId": "subj-25mcae311",
    "subjectCode": "25MCAE311",
    "subjectName": "Data Mining & Warehousing",
    "moduleId": 3,
    "topic": "Apriori Algorithm and Apriori Property",
    "questionText": "State the Apriori property. Trace the Apriori algorithm step-by-step to find all frequent itemsets for a transaction database with minimum support = 50% and minimum confidence = 70%.",
    "marks": 10,
    "bloomsLevel": "L3 - Apply",
    "courseOutcome": "CO3",
    "difficulty": "Hard",
    "createdBy": "Mr. Siva Rama Krishna",
    "creatorLecturerId": "122401198",
    "createdAt": "2026-02-15",
    "solution": "Apriori property: All non-empty subsets of a frequent itemset must also be frequent (anti-monotonicity). Candidates C_k are generated by joining L_{k-1} with itself and pruned using subset checking.",
    "usageCount": 0,
    "updatedAt": "2026-02-15"
  },
  {
    "id": "qb-dm-8",
    "subjectId": "subj-25mcae311",
    "subjectCode": "25MCAE311",
    "subjectName": "Data Mining & Warehousing",
    "moduleId": 3,
    "topic": "FP-Growth Algorithm & FP-Tree Construction",
    "questionText": "Explain how the FP-Growth algorithm overcomes the candidate generation bottleneck of the Apriori algorithm. Describe the construction of an FP-Tree.",
    "marks": 10,
    "bloomsLevel": "L3 - Apply",
    "courseOutcome": "CO3",
    "difficulty": "Medium",
    "createdBy": "Mr. Siva Rama Krishna",
    "creatorLecturerId": "122401198",
    "createdAt": "2026-02-15",
    "solution": "FP-Growth uses a compact Frequent Pattern Tree (FP-Tree) structure to store item frequencies without generating C_k candidate sets. It discovers patterns by building conditional pattern bases and conditional FP-trees.",
    "usageCount": 0,
    "updatedAt": "2026-02-15"
  },
  {
    "id": "qb-dm-9",
    "subjectId": "subj-25mcae311",
    "subjectCode": "25MCAE311",
    "subjectName": "Data Mining & Warehousing",
    "moduleId": 3,
    "topic": "Correlation Measures (Lift, Chi-Square)",
    "questionText": "Formulate the mathematical definitions of Support, Confidence, and Lift for an association rule A => B. Explain why Lift is critical when Confidence is misleading.",
    "marks": 5,
    "bloomsLevel": "L2 - Understand",
    "courseOutcome": "CO3",
    "difficulty": "Medium",
    "createdBy": "Mr. Siva Rama Krishna",
    "creatorLecturerId": "122401198",
    "createdAt": "2026-02-15",
    "solution": "Support(A=>B) = P(A union B). Confidence(A=>B) = P(B|A). Lift(A=>B) = P(A union B) / (P(A) * P(B)). Lift > 1 indicates positive correlation; Lift = 1 indicates independence.",
    "usageCount": 0,
    "updatedAt": "2026-02-15"
  },
  {
    "id": "qb-dm-9b",
    "subjectId": "subj-25mcae311",
    "subjectCode": "25MCAE311",
    "subjectName": "Data Mining & Warehousing",
    "moduleId": 3,
    "topic": "Mining Multilevel Association Rules",
    "questionText": "Discuss methods for mining multilevel and multidimensional association rules. Explain the concept of uniform support versus reduced support across levels.",
    "marks": 5,
    "bloomsLevel": "L3 - Apply",
    "courseOutcome": "CO3",
    "difficulty": "Medium",
    "createdBy": "Mr. Siva Rama Krishna",
    "creatorLecturerId": "122401198",
    "createdAt": "2026-02-15",
    "solution": "Multilevel rules operate on taxonomies. Uniform support uses identical thresholds across hierarchies, which may miss niche lower-level items. Reduced support lowers thresholds for deeper hierarchy levels.",
    "updatedAt": "2026-02-15",
    "usageCount": 0
  },
  {
    "id": "qb-dm-10",
    "subjectId": "subj-25mcae311",
    "subjectCode": "25MCAE311",
    "subjectName": "Data Mining & Warehousing",
    "moduleId": 4,
    "topic": "Decision Tree Induction Process",
    "questionText": "Explain the ID3 decision tree induction algorithm. Derive the formulas for Entropy, Information Gain, and Split Info (Gain Ratio) used in attribute selection.",
    "marks": 10,
    "bloomsLevel": "L3 - Apply",
    "courseOutcome": "CO4",
    "difficulty": "Medium",
    "createdBy": "Mr. Siva Rama Krishna",
    "creatorLecturerId": "122401198",
    "createdAt": "2026-02-15",
    "solution": "Entropy H(S) = -sum(p_i * log2(p_i)). Information Gain Gain(S, A) = H(S) - sum(|S_v|/|S| * H(S_v)). ID3 selects the attribute maximizing Gain. C4.5 uses Gain Ratio to penalize multivalued attributes.",
    "usageCount": 0,
    "updatedAt": "2026-02-15"
  },
  {
    "id": "qb-dm-11",
    "subjectId": "subj-25mcae311",
    "subjectCode": "25MCAE311",
    "subjectName": "Data Mining & Warehousing",
    "moduleId": 4,
    "topic": "Bayes Theorem and Naive Bayes Classifier",
    "questionText": "State Bayes Theorem. Explain the conditional independence assumption in Naive Bayes classification and demonstrate how it handles zero-frequency probabilities using Laplace correction.",
    "marks": 10,
    "bloomsLevel": "L3 - Apply",
    "courseOutcome": "CO4",
    "difficulty": "Medium",
    "createdBy": "Mr. Siva Rama Krishna",
    "creatorLecturerId": "122401198",
    "createdAt": "2026-02-15",
    "solution": "P(C|X) = P(X|C)*P(C) / P(X). Naive assumption: P(X|C) = prod(P(x_i|C)). Laplace correction adds 1 to numerator and q to denominator to prevent probability zeroing.",
    "usageCount": 0,
    "updatedAt": "2026-02-15"
  },
  {
    "id": "qb-dm-12",
    "subjectId": "subj-25mcae311",
    "subjectCode": "25MCAE311",
    "subjectName": "Data Mining & Warehousing",
    "moduleId": 4,
    "topic": "Confusion Matrix and Model Performance Metrics",
    "questionText": "Construct a Confusion Matrix for binary classification. Define Precision, Recall, F1-Score, Specificity, and ROC-AUC curve.",
    "marks": 5,
    "bloomsLevel": "L2 - Understand",
    "courseOutcome": "CO4",
    "difficulty": "Easy",
    "createdBy": "Mr. Siva Rama Krishna",
    "creatorLecturerId": "122401198",
    "createdAt": "2026-02-15",
    "solution": "Precision = TP / (TP + FP). Recall = TP / (TP + FN). F1-Score = 2 * (Precision * Recall) / (Precision + Recall). Specificity = TN / (TN + FP). ROC curves plot True Positive Rate against False Positive Rate.",
    "usageCount": 0,
    "updatedAt": "2026-02-15"
  },
  {
    "id": "qb-dm-12b",
    "subjectId": "subj-25mcae311",
    "subjectCode": "25MCAE311",
    "subjectName": "Data Mining & Warehousing",
    "moduleId": 4,
    "topic": "Handling Overfitting: Tree Pruning",
    "questionText": "Explain Pre-pruning and Post-pruning methods for avoiding overfitting in decision tree classifiers. How does Cost-Complexity pruning work?",
    "marks": 5,
    "bloomsLevel": "L4 - Analyze",
    "courseOutcome": "CO4",
    "difficulty": "Medium",
    "createdBy": "Mr. Siva Rama Krishna",
    "creatorLecturerId": "122401198",
    "createdAt": "2026-02-15",
    "solution": "Pre-pruning halts tree construction early based on thresholds (min samples or max depth). Post-pruning grows full tree and prunes subtrees that fail validation set tests.",
    "updatedAt": "2026-02-15",
    "usageCount": 0
  },
  {
    "id": "qb-dm-13",
    "subjectId": "subj-25mcae311",
    "subjectCode": "25MCAE311",
    "subjectName": "Data Mining & Warehousing",
    "moduleId": 5,
    "topic": "k-Means Algorithm and Distance Metrics",
    "questionText": "Describe the k-Means clustering algorithm. Detail its convergence criterion, termination conditions, sensitivity to outliers, and the Elbow method for choosing k.",
    "marks": 10,
    "bloomsLevel": "L3 - Apply",
    "courseOutcome": "CO4",
    "difficulty": "Medium",
    "createdBy": "Mr. Siva Rama Krishna",
    "creatorLecturerId": "122401198",
    "createdAt": "2026-02-15",
    "solution": "Algorithm: 1. Choose k initial centroids, 2. Assign each point to closest centroid, 3. Recalculate centroids as cluster means, 4. Repeat until centroids stabilize. Elbow method plots WCSS vs k.",
    "updatedAt": "2026-02-15",
    "usageCount": 0
  },
  {
    "id": "qb-dm-14",
    "subjectId": "subj-25mcae311",
    "subjectCode": "25MCAE311",
    "subjectName": "Data Mining & Warehousing",
    "moduleId": 5,
    "topic": "DBSCAN Density-Based Spatial Clustering",
    "questionText": "Explain the DBSCAN clustering algorithm. Define Eps (epsilon), MinPts, Core points, Border points, and Noise points with illustrations.",
    "marks": 10,
    "bloomsLevel": "L4 - Analyze",
    "courseOutcome": "CO4",
    "difficulty": "Hard",
    "createdBy": "Mr. Siva Rama Krishna",
    "creatorLecturerId": "122401198",
    "createdAt": "2026-02-15",
    "solution": "DBSCAN groups points based on density. A Core point has >= MinPts within radius Eps. Border point is within Eps of a core point but has < MinPts. Noise point is neither. Capable of finding arbitrary-shaped clusters.",
    "updatedAt": "2026-02-15",
    "usageCount": 0
  },
  {
    "id": "qb-dm-15",
    "subjectId": "subj-25mcae311",
    "subjectCode": "25MCAE311",
    "subjectName": "Data Mining & Warehousing",
    "moduleId": 5,
    "topic": "Hierarchical Agglomerative & Divisive Clustering",
    "questionText": "Contrast Agglomerative (bottom-up) and Divisive (top-down) hierarchical clustering. Define single-link, complete-link, and average-link distance metrics.",
    "marks": 5,
    "bloomsLevel": "L2 - Understand",
    "courseOutcome": "CO4",
    "difficulty": "Easy",
    "createdBy": "Mr. Siva Rama Krishna",
    "creatorLecturerId": "122401198",
    "createdAt": "2026-02-15",
    "solution": "Agglomerative begins with single points and merges pairs. Divisive begins with all points and recursively splits. Single-link uses minimum pairwise distance, complete-link uses maximum, and average-link uses mean distance.",
    "updatedAt": "2026-02-15",
    "usageCount": 0
  },
  {
    "id": "qb-dm-15b",
    "subjectId": "subj-25mcae311",
    "subjectCode": "25MCAE311",
    "subjectName": "Data Mining & Warehousing",
    "moduleId": 5,
    "topic": "Outlier Detection and Modern Mining Trends",
    "questionText": "Explain distance-based and density-based (LOF) outlier detection approaches. Why is outlier detection vital in fraud analytics?",
    "marks": 5,
    "bloomsLevel": "L4 - Analyze",
    "courseOutcome": "CO4",
    "difficulty": "Medium",
    "createdBy": "Mr. Siva Rama Krishna",
    "creatorLecturerId": "122401198",
    "createdAt": "2026-02-15",
    "solution": "Distance-based approaches flag points distant from neighbors. Local Outlier Factor (LOF) computes relative density of a point compared to its local neighborhood.",
    "updatedAt": "2026-02-15",
    "usageCount": 0
  },
  {
    "id": "qb-dm-16",
    "subjectId": "subj-25mcae311",
    "subjectCode": "25MCAE311",
    "subjectName": "Data Mining & Warehousing",
    "moduleId": 1,
    "topic": "Data Integration & Redundancy Analysis",
    "questionText": "Discuss the challenges of entity identification and attribute redundancy during Data Integration. Demonstrate how Pearson's correlation coefficient and Chi-Square tests detect redundant numeric and nominal attributes.",
    "marks": 10,
    "bloomsLevel": "L3 - Apply",
    "courseOutcome": "CO1",
    "difficulty": "Medium",
    "createdBy": "Mr. Siva Rama Krishna",
    "creatorLecturerId": "122401198",
    "createdAt": "2026-03-01",
    "solution": "Entity identification reconciles schema mismatches across heterogeneous sources using metadata keys. For nominal data, Chi-Square compares observed vs expected joint frequencies: chi^2 = sum((O - E)^2 / E). For numeric pairs, Pearson correlation r = sum((a_i - mean_a)(b_i - mean_b)) / (n * sigma_a * sigma_b); values near +1 or -1 justify dropping redundant attributes.",
    "updatedAt": "2026-03-01",
    "usageCount": 0
  },
  {
    "id": "qb-dm-17",
    "subjectId": "subj-25mcae311",
    "subjectCode": "25MCAE311",
    "subjectName": "Data Mining & Warehousing",
    "moduleId": 1,
    "topic": "Data Discretization and Concept Hierarchy",
    "questionText": "Explain Data Discretization and Concept Hierarchy Generation. Compare equal-width vs equal-frequency binning and entropy-based supervised discretization.",
    "marks": 10,
    "bloomsLevel": "L2 - Understand",
    "courseOutcome": "CO1",
    "difficulty": "Medium",
    "createdBy": "Mr. Siva Rama Krishna",
    "creatorLecturerId": "122401198",
    "createdAt": "2026-03-01",
    "solution": "Discretization replaces raw continuous attributes with interval labels, forming concept hierarchies (e.g., exact age -> youth/middle-aged/senior). Equal-width divides range into k uniform intervals W=(max-min)/k; equal-frequency places N/k items per bin to resist skew. Entropy discretization recursively selects split thresholds minimizing weighted class entropy.",
    "updatedAt": "2026-03-01",
    "usageCount": 0
  },
  {
    "id": "qb-dm-18",
    "subjectId": "subj-25mcae311",
    "subjectCode": "25MCAE311",
    "subjectName": "Data Mining & Warehousing",
    "moduleId": 1,
    "topic": "Data Transformation (Normalization, Aggregation)",
    "questionText": "Given attribute values [200, 300, 400, 600, 1000], compute: (i) Min-Max normalized values in [0, 1], (ii) Z-score normalized values, and (iii) Normalization by decimal scaling.",
    "marks": 5,
    "bloomsLevel": "L3 - Apply",
    "courseOutcome": "CO1",
    "difficulty": "Medium",
    "createdBy": "Mr. Siva Rama Krishna",
    "creatorLecturerId": "122401198",
    "createdAt": "2026-03-01",
    "solution": "Min=200, Max=1000, Range=800. (i) Min-Max: [0, 0.125, 0.25, 0.50, 1.0]. (ii) Mean=500, Variance=80000, StdDev=282.84 => Z-scores: [-1.06, -0.71, -0.35, +0.35, +1.77]. (iii) Max |v|=1000 requires j=4 (10^4=10000) => [0.02, 0.03, 0.04, 0.06, 0.10].",
    "updatedAt": "2026-03-01",
    "usageCount": 0
  },
  {
    "id": "qb-dm-19",
    "subjectId": "subj-25mcae311",
    "subjectCode": "25MCAE311",
    "subjectName": "Data Mining & Warehousing",
    "moduleId": 1,
    "topic": "Data Cleaning Techniques",
    "questionText": "Outline five strategies for handling missing values in real-world datasets and explain when median or model-based imputation outperforms simple tuple deletion.",
    "marks": 5,
    "bloomsLevel": "L4 - Analyze",
    "courseOutcome": "CO1",
    "difficulty": "Easy",
    "createdBy": "Mr. Siva Rama Krishna",
    "creatorLecturerId": "122401198",
    "createdAt": "2026-03-01",
    "solution": "Strategies: 1. Ignore tuple (lossy unless class label missing), 2. Manual fill, 3. Global constant ('Unknown'), 4. Attribute mean/median for class/cluster, 5. Predictive imputation (regression/Bayesian/k-NN). Median outperforms mean on skewed distributions with outliers; regression imputation preserves feature covariance when >5% rows are incomplete.",
    "updatedAt": "2026-03-01",
    "usageCount": 0
  },
  {
    "id": "qb-dm-20",
    "subjectId": "subj-25mcae311",
    "subjectCode": "25MCAE311",
    "subjectName": "Data Mining & Warehousing",
    "moduleId": 2,
    "topic": "Data Warehouse Architecture (Tiered)",
    "questionText": "Draw and explain the Three-Tier Data Warehouse Architecture in detail. Differentiate between operational OLTP databases and analytical OLAP Data Warehouses across six key dimensions.",
    "marks": 10,
    "bloomsLevel": "L2 - Understand",
    "courseOutcome": "CO2",
    "difficulty": "Easy",
    "createdBy": "Mr. Siva Rama Krishna",
    "creatorLecturerId": "122401198",
    "createdAt": "2026-03-01",
    "solution": "Three Tiers: Bottom Tier (Data Warehouse Server + ETL Back-end Gateway), Middle Tier (ROLAP/MOLAP OLAP Server), Top Tier (Front-end BI reporting & data mining tools). OLTP vs OLAP differs across: Users (clerks vs managers), Function (day-to-day vs decision support), DB Design (ER vs Star/Snowflake), Data (current vs historical), Access (short atomic R/W vs complex read-mostly scans), Metric (throughput vs query response).",
    "updatedAt": "2026-03-01",
    "usageCount": 0
  },
  {
    "id": "qb-dm-21",
    "subjectId": "subj-25mcae311",
    "subjectCode": "25MCAE311",
    "subjectName": "Data Mining & Warehousing",
    "moduleId": 2,
    "topic": "Fact and Dimension Tables",
    "questionText": "Design a Healthcare Clinical Data Warehouse using a Star Schema with Fact table 'Admissions_Fact' and four Dimension tables. Explain Factless Fact Tables and Slowly Changing Dimensions (SCD Types 1, 2, and 3).",
    "marks": 10,
    "bloomsLevel": "L3 - Apply",
    "courseOutcome": "CO2",
    "difficulty": "Medium",
    "createdBy": "Mr. Siva Rama Krishna",
    "creatorLecturerId": "122401198",
    "createdAt": "2026-03-01",
    "solution": "Dimensions: Patient_Dim, Doctor_Dim, Department_Dim, Time_Dim linking via surrogate foreign keys to Admissions_Fact (length_of_stay, total_cost, procedure_count). Factless fact tables capture events without numeric measures (e.g., attendance/tracking). SCD Type 1 overwrites old values; Type 2 adds versioned historical rows with effective dates/current flags; Type 3 stores previous value in an extra column.",
    "updatedAt": "2026-03-01",
    "usageCount": 0
  },
  {
    "id": "qb-dm-22",
    "subjectId": "subj-25mcae311",
    "subjectCode": "25MCAE311",
    "subjectName": "Data Mining & Warehousing",
    "moduleId": 2,
    "topic": "Data Warehouse Architecture (Tiered)",
    "questionText": "What are Enterprise Data Warehouses, Data Marts, and Virtual Warehouses? Discuss Top-Down (Inmon) versus Bottom-Up (Kimball) data warehouse design methodologies.",
    "marks": 5,
    "bloomsLevel": "L2 - Understand",
    "courseOutcome": "CO2",
    "difficulty": "Medium",
    "createdBy": "Mr. Siva Rama Krishna",
    "creatorLecturerId": "122401198",
    "createdAt": "2026-03-01",
    "solution": "EDW integrates corporate-wide subjects; Data Marts target specific departments; Virtual Warehouses expose operational views without physical ETL stores. Inmon (Top-Down) builds a normalized CIF/EDW first before departmental marts; Kimball (Bottom-Up) delivers rapid Star-Schema Data Marts united via a Conformed Dimension Bus.",
    "updatedAt": "2026-03-01",
    "usageCount": 0
  },
  {
    "id": "qb-dm-23",
    "subjectId": "subj-25mcae311",
    "subjectCode": "25MCAE311",
    "subjectName": "Data Mining & Warehousing",
    "moduleId": 2,
    "topic": "OLAP Operations (Slice, Dice, Drill-down, Roll-up)",
    "questionText": "Explain Bitmap Indexing and Join Indexing in Data Warehouses. Illustrate how bitmap AND/OR bitwise operations accelerate multi-attribute OLAP queries.",
    "marks": 5,
    "bloomsLevel": "L4 - Analyze",
    "courseOutcome": "CO2",
    "difficulty": "Hard",
    "createdBy": "Mr. Siva Rama Krishna",
    "creatorLecturerId": "122401198",
    "createdAt": "2026-03-01",
    "solution": "Bitmap indexing represents each distinct low-cardinality domain value as an N-bit vector (1 bit per tuple), permitting ultra-fast CPU bitwise AND/OR filtering before disk fetches. Join indexing precomputes joinable RID pairs across fact and dimension tables, eliminating expensive runtime star-join scans.",
    "updatedAt": "2026-03-01",
    "usageCount": 0
  },
  {
    "id": "qb-dm-24",
    "subjectId": "subj-25mcae311",
    "subjectCode": "25MCAE311",
    "subjectName": "Data Mining & Warehousing",
    "moduleId": 3,
    "topic": "Apriori Algorithm and Apriori Property",
    "questionText": "Given transactions T1:{A,B,C}, T2:{A,B,D}, T3:{B,C,E}, T4:{A,B,C,E}, T5:{A,C,D} with min_sup = 60% (3 transactions) and min_conf = 75%, apply the Apriori algorithm to extract all frequent itemsets and valid strong association rules.",
    "marks": 10,
    "bloomsLevel": "L3 - Apply",
    "courseOutcome": "CO3",
    "difficulty": "Hard",
    "createdBy": "Mr. Siva Rama Krishna",
    "creatorLecturerId": "122401198",
    "createdAt": "2026-03-01",
    "solution": "C1/L1 (sup>=3): {A}:4, {B}:4, {C}:4 (D:2, E:2 pruned). L2 candidates: {A,B}:3, {A,C}:3, {B,C}:3 -> all pass min_sup=3. C3={A,B,C}: count=2 (T1, T4) < 3 => L3 empty. Strong rules from L2 (conf>=75%): A->B (3/4=75%), B->A (75%), A->C (75%), C->A (75%), B->C (75%), C->B (75%). All 6 rules are strong.",
    "updatedAt": "2026-03-01",
    "usageCount": 0
  },
  {
    "id": "qb-dm-25",
    "subjectId": "subj-25mcae311",
    "subjectCode": "25MCAE311",
    "subjectName": "Data Mining & Warehousing",
    "moduleId": 3,
    "topic": "FP-Growth Algorithm & FP-Tree Construction",
    "questionText": "Construct the Frequent Pattern Tree (FP-Tree) and derive conditional pattern bases for transactions T1:{f,a,c,d,g,i,m,p}, T2:{a,b,c,f,l,m,o}, T3:{b,f,h,j,o}, T4:{b,c,k,s,p}, T5:{a,f,c,e,l,p,m,n} using min_sup = 3.",
    "marks": 10,
    "bloomsLevel": "L4 - Analyze",
    "courseOutcome": "CO3",
    "difficulty": "Hard",
    "createdBy": "Mr. Siva Rama Krishna",
    "creatorLecturerId": "122401198",
    "createdAt": "2026-03-01",
    "solution": "1-item support >=3 sorted descending (F-list): f:4, c:4, a:3, b:3, m:3, p:3. Ordered transactions inserted: T1(f,c,a,m,p), T2(f,c,a,b,m), T3(f,b), T4(c,b,p), T5(f,c,a,m,p). Build header table + node links; bottom-up conditional pattern bases yield {p}: (fcam:2, cb:1) -> conditional FP-tree {c:3}, yielding frequent pattern {c,p}:3; repeat similarly for m, b, a, c.",
    "updatedAt": "2026-03-01",
    "usageCount": 0
  },
  {
    "id": "qb-dm-26",
    "subjectId": "subj-25mcae311",
    "subjectCode": "25MCAE311",
    "subjectName": "Data Mining & Warehousing",
    "moduleId": 3,
    "topic": "Apriori Algorithm and Apriori Property",
    "questionText": "Describe four efficiency optimization techniques for improving Apriori performance: Hash-based itemset counting, Transaction Reduction, Partitioning, and Sampling.",
    "marks": 5,
    "bloomsLevel": "L2 - Understand",
    "courseOutcome": "CO3",
    "difficulty": "Medium",
    "createdBy": "Mr. Siva Rama Krishna",
    "creatorLecturerId": "122401198",
    "createdAt": "2026-03-01",
    "solution": "Hash-based pruning hashes 2-itemsets into buckets and eliminates buckets under threshold before C2 generation. Transaction reduction discards transactions lacking frequent k-itemsets. Partitioning runs in 2 DB scans by finding local frequent sets inside partitions then validating globally. Sampling mines a memory-resident sample with relaxed min_sup.",
    "updatedAt": "2026-03-01",
    "usageCount": 0
  },
  {
    "id": "qb-dm-27",
    "subjectId": "subj-25mcae311",
    "subjectCode": "25MCAE311",
    "subjectName": "Data Mining & Warehousing",
    "moduleId": 3,
    "topic": "Correlation Measures (Lift, Chi-Square)",
    "questionText": "Define Closed Frequent Itemsets and Maximal Frequent Itemsets. Given a 2x2 contingency table where P(Game)=0.60, P(Video)=0.75, P(Game & Video)=0.40, evaluate Support, Confidence, and Lift for Game => Video.",
    "marks": 5,
    "bloomsLevel": "L3 - Apply",
    "courseOutcome": "CO3",
    "difficulty": "Medium",
    "createdBy": "Mr. Siva Rama Krishna",
    "creatorLecturerId": "122401198",
    "createdAt": "2026-03-01",
    "solution": "Closed itemset X has no proper superset Y with identical support; Maximal X has no frequent superset Y. Support(Game=>Video) = 0.40 (40%). Confidence = 0.40 / 0.60 = 66.7%. Lift = 0.40 / (0.60 * 0.75) = 0.40 / 0.45 = 0.89 < 1, proving Game and Video are actually negatively correlated despite 66.7% confidence.",
    "updatedAt": "2026-03-01",
    "usageCount": 0
  },
  {
    "id": "qb-dm-28",
    "subjectId": "subj-25mcae311",
    "subjectCode": "25MCAE311",
    "subjectName": "Data Mining & Warehousing",
    "moduleId": 4,
    "topic": "Entropy, Information Gain and Gini Index",
    "questionText": "Compare Information Gain (ID3), Gain Ratio (C4.5), and Gini Index (CART) attribute selection measures. Compute the Gini Index reduction if a dataset of 14 tuples (9 Yes, 5 No) splits into subset D1 (6 tuples: 5 Yes, 1 No) and subset D2 (8 tuples: 4 Yes, 4 No).",
    "marks": 10,
    "bloomsLevel": "L4 - Analyze",
    "courseOutcome": "CO4",
    "difficulty": "Hard",
    "createdBy": "Mr. Siva Rama Krishna",
    "creatorLecturerId": "122401198",
    "createdAt": "2026-03-01",
    "solution": "Gini(D) = 1 - (9/14)^2 - (5/14)^2 = 1 - 0.413 - 0.128 = 0.459. Gini(D1) = 1 - (5/6)^2 - (1/6)^2 = 0.278. Gini(D2) = 1 - (4/8)^2 - (4/8)^2 = 0.500. Weighted Gini_split = (6/14)*0.278 + (8/14)*0.500 = 0.119 + 0.286 = 0.405. Delta Gini = 0.459 - 0.405 = 0.054 impurity reduction.",
    "updatedAt": "2026-03-01",
    "usageCount": 0
  },
  {
    "id": "qb-dm-29",
    "subjectId": "subj-25mcae311",
    "subjectCode": "25MCAE311",
    "subjectName": "Data Mining & Warehousing",
    "moduleId": 4,
    "topic": "k-Nearest Neighbors (k-NN) Classification",
    "questionText": "Explain Lazy Learning vs Eager Learning using the k-Nearest Neighbors (k-NN) algorithm. Given training records (Height, Weight, Class): (160, 55, Normal), (175, 85, Overweight), (168, 62, Normal), (180, 92, Overweight), classify test point (170, 70) with k=3 using Euclidean distance.",
    "marks": 10,
    "bloomsLevel": "L3 - Apply",
    "courseOutcome": "CO4",
    "difficulty": "Medium",
    "createdBy": "Mr. Siva Rama Krishna",
    "creatorLecturerId": "122401198",
    "createdAt": "2026-03-01",
    "solution": "Lazy learners defer generalization until query time. Distances to (170, 70): d1 = sqrt(10^2+15^2) = 18.03 (Normal); d2 = sqrt(5^2+15^2) = 15.81 (Overweight); d3 = sqrt(2^2+8^2) = 8.25 (Normal); d4 = sqrt(10^2+22^2) = 24.17 (Overweight). Top 3 nearest are P3(8.25, Normal), P2(15.81, Overweight), P1(18.03, Normal). Majority vote (2 Normal vs 1 Overweight) predicts 'Normal'.",
    "updatedAt": "2026-03-01",
    "usageCount": 0
  },
  {
    "id": "qb-dm-30",
    "subjectId": "subj-25mcae311",
    "subjectCode": "25MCAE311",
    "subjectName": "Data Mining & Warehousing",
    "moduleId": 4,
    "topic": "Confusion Matrix and Model Performance Metrics",
    "questionText": "Discuss Holdout, Random Subsampling, k-Fold Cross-Validation, and Bootstrap methods for evaluating classifier accuracy. Why is Stratified k-Fold essential for imbalanced medical datasets?",
    "marks": 5,
    "bloomsLevel": "L2 - Understand",
    "courseOutcome": "CO4",
    "difficulty": "Medium",
    "createdBy": "Mr. Siva Rama Krishna",
    "creatorLecturerId": "122401198",
    "createdAt": "2026-03-01",
    "solution": "Holdout partitions data once (e.g., 70/30). k-Fold splits into k equal folds, iteratively training on k-1 and testing on 1 so every sample tests once. Bootstrap samples with replacement (0.632 estimator). Stratified k-Fold preserves exact minority/majority class proportions across every fold, preventing biased fold metrics on rare diseases.",
    "updatedAt": "2026-03-01",
    "usageCount": 0
  },
  {
    "id": "qb-dm-31",
    "subjectId": "subj-25mcae311",
    "subjectCode": "25MCAE311",
    "subjectName": "Data Mining & Warehousing",
    "moduleId": 4,
    "topic": "Bayes Theorem and Naive Bayes Classifier",
    "questionText": "Compare Bagging (Random Forests) and Boosting (AdaBoost/Gradient Boosting) ensemble classification methods. How do they reduce variance versus bias?",
    "marks": 5,
    "bloomsLevel": "L4 - Analyze",
    "courseOutcome": "CO4",
    "difficulty": "Medium",
    "createdBy": "Mr. Siva Rama Krishna",
    "creatorLecturerId": "122401198",
    "createdAt": "2026-03-01",
    "solution": "Bagging trains independent classifiers in parallel on bootstrap samples and aggregates predictions by majority voting, primarily reducing variance and overfitting (e.g., Random Forest adds feature sub-sampling). Boosting trains weak learners sequentially, upweighting misclassified examples so successive models correct prior errors, significantly lowering bias.",
    "updatedAt": "2026-03-01",
    "usageCount": 0
  },
  {
    "id": "qb-dm-32",
    "subjectId": "subj-25mcae311",
    "subjectCode": "25MCAE311",
    "subjectName": "Data Mining & Warehousing",
    "moduleId": 5,
    "topic": "k-Means Algorithm and Distance Metrics",
    "questionText": "Execute two full iterations of the k-Means algorithm (k=2) on the 2D points A1(2,10), A2(2,5), A3(8,4), A4(5,8), A5(7,5), A6(6,4), A7(1,2), A8(4,9) using initial centroids A1(2,10) and A4(5,8) and Euclidean distance.",
    "marks": 10,
    "bloomsLevel": "L3 - Apply",
    "courseOutcome": "CO4",
    "difficulty": "Hard",
    "createdBy": "Mr. Siva Rama Krishna",
    "creatorLecturerId": "122401198",
    "createdAt": "2026-03-01",
    "solution": "Iter 1 with C1=(2,10), C2=(5,8): Assign A1(2,10), A2(2,5), A7(1,2) to C1? Check A2: d(A2,C1)=5 vs d(A2,C2)=sqrt(9+9)=4.24 => A2 joins C2. So C1={A1,A7}, C2={A2,A3,A4,A5,A6,A8}. New C1=(1.5,6.0), C2=(5.33,5.83). Iter 2 assignments against C1(1.5,6) and C2(5.33,5.83): C1={A1,A2,A7}, C2={A3,A4,A5,A6,A8}; updated means C1=(1.67,5.67), C2=(6.0,6.0). Continue until convergence.",
    "updatedAt": "2026-03-01",
    "usageCount": 0
  },
  {
    "id": "qb-dm-33",
    "subjectId": "subj-25mcae311",
    "subjectCode": "25MCAE311",
    "subjectName": "Data Mining & Warehousing",
    "moduleId": 5,
    "topic": "k-Medoids (PAM) Algorithm",
    "questionText": "Explain the Partitioning Around Medoids (PAM / k-Medoids) clustering algorithm and detail the four swap-cost cases for replacing a current medoid o_m with a non-medoid object o_h. Why is k-Medoids more robust than k-Means?",
    "marks": 10,
    "bloomsLevel": "L4 - Analyze",
    "courseOutcome": "CO4",
    "difficulty": "Hard",
    "createdBy": "Mr. Siva Rama Krishna",
    "creatorLecturerId": "122401198",
    "createdAt": "2026-03-01",
    "solution": "k-Medoids selects actual representative objects (medoids) minimizing absolute error E = sum |p - o_i|. During PAM swap evaluation (replacing o_m by o_h), total swap cost sum_j C_{jmh} evaluates each non-medoid j across 4 cases: j leaves o_m for second-nearest medoid, j shifts to o_h, j remains closer to another medoid, or j swaps from other medoid to o_h. Using actual medians resists extreme outlier distortion.",
    "updatedAt": "2026-03-01",
    "usageCount": 0
  },
  {
    "id": "qb-dm-34",
    "subjectId": "subj-25mcae311",
    "subjectCode": "25MCAE311",
    "subjectName": "Data Mining & Warehousing",
    "moduleId": 5,
    "topic": "Types of Data in Cluster Analysis",
    "questionText": "Classify the major data types encountered in cluster analysis (interval-scaled, binary symmetric/asymmetric, nominal, ordinal, ratio-scaled) and state appropriate dissimilarity formulas for mixed-type attributes.",
    "marks": 5,
    "bloomsLevel": "L2 - Understand",
    "courseOutcome": "CO4",
    "difficulty": "Easy",
    "createdBy": "Mr. Siva Rama Krishna",
    "creatorLecturerId": "122401198",
    "createdAt": "2026-03-01",
    "solution": "Interval attributes use Manhattan/Euclidean/Minkowski distance after z-score standardization. Symmetric binary uses simple matching; asymmetric binary uses Jaccard coefficient (ignoring 0-0 matches). Nominal uses mismatch ratio (p-m)/p. Ordinal maps rank r to [0,1] via (r-1)/(M-1). Mixed types combine weighted indicator terms via Gower's similarity coefficient.",
    "updatedAt": "2026-03-01",
    "usageCount": 0
  },
  {
    "id": "qb-dm-35",
    "subjectId": "subj-25mcae311",
    "subjectCode": "25MCAE311",
    "subjectName": "Data Mining & Warehousing",
    "moduleId": 5,
    "topic": "Outlier Detection and Modern Mining Trends",
    "questionText": "Explain cluster validation using the Silhouette Coefficient and discuss real-world applications of Spatial Data Mining, Web Usage Mining, and Text Mining.",
    "marks": 5,
    "bloomsLevel": "L5 - Evaluate",
    "courseOutcome": "CO4",
    "difficulty": "Medium",
    "createdBy": "Mr. Siva Rama Krishna",
    "creatorLecturerId": "122401198",
    "createdAt": "2026-03-01",
    "solution": "Silhouette Coefficient s(i) = (b(i) - a(i)) / max(a(i), b(i)), where a(i) is mean intra-cluster cohesion distance and b(i) is nearest-cluster separation distance, spanning [-1, +1] (closer to +1 implies tight well-separated clusters). Applications: Spatial mining detects GIS hotspots; Web usage mining discovers clickstream personalization paths; Text mining automates TF-IDF topic modeling & sentiment classification.",
    "updatedAt": "2026-03-01",
    "usageCount": 0
  },
  ...EXTRA_SUBJECT_QUESTION_BANKS,
];

export const INITIAL_BLUEPRINTS: ExamBlueprint[] = [
  // Cloud Essentials CIE
  {
    id: 'bp-cloud-cie',
    type: 'CIE',
    examType: 'CIE',
    subjectId: 'subj-cloud-essentials',
    subjectCode: '25MCA301',
    subjectName: 'Cloud Essentials',
    semester: 3,
    academicYear: '2026-2027',
    name: 'Cloud Essentials CIE Pattern (50 Marks)',
    totalMarks: 50,
    maximumMarks: 50,
    durationMinutes: 90,
    totalFullQuestions: 4,
    questionsToAnswer: 2,
    numberOfOrPairs: 2,
    marksPerFullQuestion: 25,
    subQuestionDistribution: [10, 10, 5],
    instructions: [
      'Answer any TWO full questions choosing ONE question from each OR pair.',
      'All questions carry equal marks of 25 each.',
      'Assume suitable missing data if any, and state assumptions clearly.',
    ],
    slots: [
      { id: 'slot-c-1a', questionNumber: '1.a', moduleId: 1, marks: 10, bloomsLevel: 'L2 - Understand', courseOutcome: 'CO1', questionType: 'Descriptive', isOrAlternative: false, orGroup: 'Group-1' },
      { id: 'slot-c-1b', questionNumber: '1.b', moduleId: 1, marks: 10, bloomsLevel: 'L2 - Understand', courseOutcome: 'CO1', questionType: 'Descriptive', isOrAlternative: false, orGroup: 'Group-1' },
      { id: 'slot-c-1c', questionNumber: '1.c', moduleId: 1, marks: 5, bloomsLevel: 'L2 - Understand', courseOutcome: 'CO1', questionType: 'Descriptive', isOrAlternative: false, orGroup: 'Group-1' },
      { id: 'slot-c-2a', questionNumber: '2.a', moduleId: 2, marks: 10, bloomsLevel: 'L4 - Analyze', courseOutcome: 'CO2', questionType: 'Analytical', isOrAlternative: true, orGroup: 'Group-1' },
      { id: 'slot-c-2b', questionNumber: '2.b', moduleId: 2, marks: 10, bloomsLevel: 'L4 - Analyze', courseOutcome: 'CO2', questionType: 'Analytical', isOrAlternative: true, orGroup: 'Group-1' },
      { id: 'slot-c-2c', questionNumber: '2.c', moduleId: 2, marks: 5, bloomsLevel: 'L4 - Analyze', courseOutcome: 'CO2', questionType: 'Analytical', isOrAlternative: true, orGroup: 'Group-1' },
      { id: 'slot-c-3a', questionNumber: '3.a', moduleId: 3, marks: 10, bloomsLevel: 'L3 - Apply', courseOutcome: 'CO3', questionType: 'Design', isOrAlternative: false, orGroup: 'Group-2' },
      { id: 'slot-c-3b', questionNumber: '3.b', moduleId: 3, marks: 10, bloomsLevel: 'L3 - Apply', courseOutcome: 'CO3', questionType: 'Design', isOrAlternative: false, orGroup: 'Group-2' },
      { id: 'slot-c-3c', questionNumber: '3.c', moduleId: 3, marks: 5, bloomsLevel: 'L3 - Apply', courseOutcome: 'CO3', questionType: 'Design', isOrAlternative: false, orGroup: 'Group-2' },
      { id: 'slot-c-4a', questionNumber: '4.a', moduleId: 4, marks: 10, bloomsLevel: 'L4 - Analyze', courseOutcome: 'CO4', questionType: 'Security', isOrAlternative: true, orGroup: 'Group-2' },
      { id: 'slot-c-4b', questionNumber: '4.b', moduleId: 4, marks: 10, bloomsLevel: 'L4 - Analyze', courseOutcome: 'CO4', questionType: 'Security', isOrAlternative: true, orGroup: 'Group-2' },
      { id: 'slot-c-4c', questionNumber: '4.c', moduleId: 4, marks: 5, bloomsLevel: 'L4 - Analyze', courseOutcome: 'CO4', questionType: 'Security', isOrAlternative: true, orGroup: 'Group-2' },
    ],
  },

  // Cloud Essentials SEE
  {
    id: 'bp-cloud-see',
    type: 'SEE',
    examType: 'SEE',
    subjectId: 'subj-cloud-essentials',
    subjectCode: '25MCA301',
    subjectName: 'Cloud Essentials',
    semester: 3,
    academicYear: '2026-2027',
    name: 'Cloud Essentials SEE Examination Pattern (100 Marks)',
    totalMarks: 100,
    maximumMarks: 100,
    durationMinutes: 180,
    totalFullQuestions: 10,
    questionsToAnswer: 5,
    numberOfOrPairs: 5,
    marksPerFullQuestion: 20,
    subQuestionDistribution: [10, 10],
    instructions: [
      'Answer FIVE FULL Questions, choosing ONE full question from each module.',
      'All full questions carry equal marks of 20.',
      'Draw neat illustrative diagrams wherever necessary.',
    ],
    slots: [
      { id: 'slot-c-see-1a', questionNumber: '1.a', moduleId: 1, marks: 10, bloomsLevel: 'L2 - Understand', courseOutcome: 'CO1', questionType: 'Descriptive', isOrAlternative: false, orGroup: 'Group-1' },
      { id: 'slot-c-see-1b', questionNumber: '1.b', moduleId: 1, marks: 10, bloomsLevel: 'L2 - Understand', courseOutcome: 'CO1', questionType: 'Descriptive', isOrAlternative: false, orGroup: 'Group-1' },
      { id: 'slot-c-see-2a', questionNumber: '2.a', moduleId: 1, marks: 10, bloomsLevel: 'L2 - Understand', courseOutcome: 'CO1', questionType: 'Descriptive', isOrAlternative: true, orGroup: 'Group-1' },
      { id: 'slot-c-see-2b', questionNumber: '2.b', moduleId: 1, marks: 10, bloomsLevel: 'L2 - Understand', courseOutcome: 'CO1', questionType: 'Descriptive', isOrAlternative: true, orGroup: 'Group-1' },
      { id: 'slot-c-see-3a', questionNumber: '3.a', moduleId: 2, marks: 10, bloomsLevel: 'L4 - Analyze', courseOutcome: 'CO2', questionType: 'Analytical', isOrAlternative: false, orGroup: 'Group-2' },
      { id: 'slot-c-see-3b', questionNumber: '3.b', moduleId: 2, marks: 10, bloomsLevel: 'L4 - Analyze', courseOutcome: 'CO2', questionType: 'Analytical', isOrAlternative: false, orGroup: 'Group-2' },
      { id: 'slot-c-see-4a', questionNumber: '4.a', moduleId: 2, marks: 10, bloomsLevel: 'L4 - Analyze', courseOutcome: 'CO2', questionType: 'Analytical', isOrAlternative: true, orGroup: 'Group-2' },
      { id: 'slot-c-see-4b', questionNumber: '4.b', moduleId: 2, marks: 10, bloomsLevel: 'L4 - Analyze', courseOutcome: 'CO2', questionType: 'Analytical', isOrAlternative: true, orGroup: 'Group-2' },
      { id: 'slot-c-see-5a', questionNumber: '5.a', moduleId: 3, marks: 10, bloomsLevel: 'L3 - Apply', courseOutcome: 'CO3', questionType: 'Design', isOrAlternative: false, orGroup: 'Group-3' },
      { id: 'slot-c-see-5b', questionNumber: '5.b', moduleId: 3, marks: 10, bloomsLevel: 'L3 - Apply', courseOutcome: 'CO3', questionType: 'Design', isOrAlternative: false, orGroup: 'Group-3' },
      { id: 'slot-c-see-6a', questionNumber: '6.a', moduleId: 3, marks: 10, bloomsLevel: 'L3 - Apply', courseOutcome: 'CO3', questionType: 'Design', isOrAlternative: true, orGroup: 'Group-3' },
      { id: 'slot-c-see-6b', questionNumber: '6.b', moduleId: 3, marks: 10, bloomsLevel: 'L3 - Apply', courseOutcome: 'CO3', questionType: 'Design', isOrAlternative: true, orGroup: 'Group-3' },
      { id: 'slot-c-see-7a', questionNumber: '7.a', moduleId: 4, marks: 10, bloomsLevel: 'L4 - Analyze', courseOutcome: 'CO4', questionType: 'Security', isOrAlternative: false, orGroup: 'Group-4' },
      { id: 'slot-c-see-7b', questionNumber: '7.b', moduleId: 4, marks: 10, bloomsLevel: 'L4 - Analyze', courseOutcome: 'CO4', questionType: 'Security', isOrAlternative: false, orGroup: 'Group-4' },
      { id: 'slot-c-see-8a', questionNumber: '8.a', moduleId: 4, marks: 10, bloomsLevel: 'L4 - Analyze', courseOutcome: 'CO4', questionType: 'Security', isOrAlternative: true, orGroup: 'Group-4' },
      { id: 'slot-c-see-8b', questionNumber: '8.b', moduleId: 4, marks: 10, bloomsLevel: 'L4 - Analyze', courseOutcome: 'CO4', questionType: 'Security', isOrAlternative: true, orGroup: 'Group-4' },
      { id: 'slot-c-see-9a', questionNumber: '9.a', moduleId: 5, marks: 10, bloomsLevel: 'L3 - Apply', courseOutcome: 'CO4', questionType: 'Architecture', isOrAlternative: false, orGroup: 'Group-5' },
      { id: 'slot-c-see-9b', questionNumber: '9.b', moduleId: 5, marks: 10, bloomsLevel: 'L3 - Apply', courseOutcome: 'CO4', questionType: 'Architecture', isOrAlternative: false, orGroup: 'Group-5' },
      { id: 'slot-c-see-10a', questionNumber: '10.a', moduleId: 5, marks: 10, bloomsLevel: 'L3 - Apply', courseOutcome: 'CO4', questionType: 'Architecture', isOrAlternative: true, orGroup: 'Group-5' },
      { id: 'slot-c-see-10b', questionNumber: '10.b', moduleId: 5, marks: 10, bloomsLevel: 'L3 - Apply', courseOutcome: 'CO4', questionType: 'Architecture', isOrAlternative: true, orGroup: 'Group-5' },
    ],
  },

  // Data Mining & Warehousing CIE
  {
    id: 'bp-dmw-cie',
    type: 'CIE',
    examType: 'CIE',
    subjectId: 'subj-dmw',
    subjectCode: '25MCA302',
    subjectName: 'Data Mining and Warehousing',
    semester: 3,
    academicYear: '2026-2027',
    name: 'Data Mining & Warehousing CIE Pattern (50 Marks)',
    totalMarks: 50,
    maximumMarks: 50,
    durationMinutes: 90,
    totalFullQuestions: 4,
    questionsToAnswer: 2,
    numberOfOrPairs: 2,
    marksPerFullQuestion: 25,
    subQuestionDistribution: [10, 10, 5],
    instructions: [
      'Answer any TWO full questions choosing ONE question from each OR pair.',
      'All questions carry equal marks of 25 each.',
    ],
    slots: [
      { id: 'slot-d-1a', questionNumber: '1.a', moduleId: 1, marks: 10, bloomsLevel: 'L2 - Understand', courseOutcome: 'CO1', questionType: 'Descriptive', isOrAlternative: false, orGroup: 'Group-1' },
      { id: 'slot-d-1b', questionNumber: '1.b', moduleId: 1, marks: 10, bloomsLevel: 'L3 - Apply', courseOutcome: 'CO1', questionType: 'Numerical', isOrAlternative: false, orGroup: 'Group-1' },
      { id: 'slot-d-1c', questionNumber: '1.c', moduleId: 1, marks: 5, bloomsLevel: 'L2 - Understand', courseOutcome: 'CO1', questionType: 'Descriptive', isOrAlternative: false, orGroup: 'Group-1' },
      { id: 'slot-d-2a', questionNumber: '2.a', moduleId: 2, marks: 10, bloomsLevel: 'L3 - Apply', courseOutcome: 'CO2', questionType: 'Design', isOrAlternative: true, orGroup: 'Group-1' },
      { id: 'slot-d-2b', questionNumber: '2.b', moduleId: 2, marks: 10, bloomsLevel: 'L3 - Apply', courseOutcome: 'CO2', questionType: 'Design', isOrAlternative: true, orGroup: 'Group-1' },
      { id: 'slot-d-2c', questionNumber: '2.c', moduleId: 2, marks: 5, bloomsLevel: 'L3 - Apply', courseOutcome: 'CO2', questionType: 'Design', isOrAlternative: true, orGroup: 'Group-1' },
      { id: 'slot-d-3a', questionNumber: '3.a', moduleId: 3, marks: 10, bloomsLevel: 'L3 - Apply', courseOutcome: 'CO3', questionType: 'Algorithmic', isOrAlternative: false, orGroup: 'Group-2' },
      { id: 'slot-d-3b', questionNumber: '3.b', moduleId: 3, marks: 10, bloomsLevel: 'L3 - Apply', courseOutcome: 'CO3', questionType: 'Algorithmic', isOrAlternative: false, orGroup: 'Group-2' },
      { id: 'slot-d-3c', questionNumber: '3.c', moduleId: 3, marks: 5, bloomsLevel: 'L3 - Apply', courseOutcome: 'CO3', questionType: 'Algorithmic', isOrAlternative: false, orGroup: 'Group-2' },
      { id: 'slot-d-4a', questionNumber: '4.a', moduleId: 4, marks: 10, bloomsLevel: 'L4 - Analyze', courseOutcome: 'CO4', questionType: 'Analytical', isOrAlternative: true, orGroup: 'Group-2' },
      { id: 'slot-d-4b', questionNumber: '4.b', moduleId: 4, marks: 10, bloomsLevel: 'L4 - Analyze', courseOutcome: 'CO4', questionType: 'Analytical', isOrAlternative: true, orGroup: 'Group-2' },
      { id: 'slot-d-4c', questionNumber: '4.c', moduleId: 4, marks: 5, bloomsLevel: 'L4 - Analyze', courseOutcome: 'CO4', questionType: 'Analytical', isOrAlternative: true, orGroup: 'Group-2' },
    ],
  },

  // Data Mining & Warehousing SEE
  {
    id: 'bp-dmw-see',
    type: 'SEE',
    examType: 'SEE',
    subjectId: 'subj-dmw',
    subjectCode: '25MCA302',
    subjectName: 'Data Mining and Warehousing',
    semester: 3,
    academicYear: '2026-2027',
    name: 'Data Mining & Warehousing SEE Pattern (100 Marks)',
    totalMarks: 100,
    maximumMarks: 100,
    durationMinutes: 180,
    totalFullQuestions: 10,
    questionsToAnswer: 5,
    numberOfOrPairs: 5,
    marksPerFullQuestion: 20,
    subQuestionDistribution: [10, 10],
    instructions: [
      'Answer FIVE FULL Questions, choosing ONE full question from each module.',
      'All full questions carry equal marks of 20.',
    ],
    slots: [
      { id: 'slot-d-see-1a', questionNumber: '1.a', moduleId: 1, marks: 10, bloomsLevel: 'L2 - Understand', courseOutcome: 'CO1', questionType: 'Descriptive', isOrAlternative: false, orGroup: 'Group-1' },
      { id: 'slot-d-see-1b', questionNumber: '1.b', moduleId: 1, marks: 10, bloomsLevel: 'L3 - Apply', courseOutcome: 'CO1', questionType: 'Numerical', isOrAlternative: false, orGroup: 'Group-1' },
      { id: 'slot-d-see-2a', questionNumber: '2.a', moduleId: 1, marks: 10, bloomsLevel: 'L2 - Understand', courseOutcome: 'CO1', questionType: 'Descriptive', isOrAlternative: true, orGroup: 'Group-1' },
      { id: 'slot-d-see-2b', questionNumber: '2.b', moduleId: 1, marks: 10, bloomsLevel: 'L2 - Understand', courseOutcome: 'CO1', questionType: 'Descriptive', isOrAlternative: true, orGroup: 'Group-1' },
      { id: 'slot-d-see-3a', questionNumber: '3.a', moduleId: 2, marks: 10, bloomsLevel: 'L3 - Apply', courseOutcome: 'CO2', questionType: 'Design', isOrAlternative: false, orGroup: 'Group-2' },
      { id: 'slot-d-see-3b', questionNumber: '3.b', moduleId: 2, marks: 10, bloomsLevel: 'L3 - Apply', courseOutcome: 'CO2', questionType: 'Design', isOrAlternative: false, orGroup: 'Group-2' },
      { id: 'slot-d-see-4a', questionNumber: '4.a', moduleId: 2, marks: 10, bloomsLevel: 'L3 - Apply', courseOutcome: 'CO2', questionType: 'Comparison', isOrAlternative: true, orGroup: 'Group-2' },
      { id: 'slot-d-see-4b', questionNumber: '4.b', moduleId: 2, marks: 10, bloomsLevel: 'L3 - Apply', courseOutcome: 'CO2', questionType: 'OLAP', isOrAlternative: true, orGroup: 'Group-2' },
      { id: 'slot-d-see-5a', questionNumber: '5.a', moduleId: 3, marks: 10, bloomsLevel: 'L3 - Apply', courseOutcome: 'CO3', questionType: 'Algorithmic', isOrAlternative: false, orGroup: 'Group-3' },
      { id: 'slot-d-see-5b', questionNumber: '5.b', moduleId: 3, marks: 10, bloomsLevel: 'L3 - Apply', courseOutcome: 'CO3', questionType: 'Algorithmic', isOrAlternative: false, orGroup: 'Group-3' },
      { id: 'slot-d-see-6a', questionNumber: '6.a', moduleId: 3, marks: 10, bloomsLevel: 'L3 - Apply', courseOutcome: 'CO3', questionType: 'Algorithmic', isOrAlternative: true, orGroup: 'Group-3' },
      { id: 'slot-d-see-6b', questionNumber: '6.b', moduleId: 3, marks: 10, bloomsLevel: 'L3 - Apply', courseOutcome: 'CO3', questionType: 'Algorithmic', isOrAlternative: true, orGroup: 'Group-3' },
      { id: 'slot-d-see-7a', questionNumber: '7.a', moduleId: 4, marks: 10, bloomsLevel: 'L4 - Analyze', courseOutcome: 'CO4', questionType: 'Analytical', isOrAlternative: false, orGroup: 'Group-4' },
      { id: 'slot-d-see-7b', questionNumber: '7.b', moduleId: 4, marks: 10, bloomsLevel: 'L4 - Analyze', courseOutcome: 'CO4', questionType: 'Analytical', isOrAlternative: false, orGroup: 'Group-4' },
      { id: 'slot-d-see-8a', questionNumber: '8.a', moduleId: 4, marks: 10, bloomsLevel: 'L4 - Analyze', courseOutcome: 'CO4', questionType: 'Analytical', isOrAlternative: true, orGroup: 'Group-4' },
      { id: 'slot-d-see-8b', questionNumber: '8.b', moduleId: 4, marks: 10, bloomsLevel: 'L4 - Analyze', courseOutcome: 'CO4', questionType: 'Analytical', isOrAlternative: true, orGroup: 'Group-4' },
      { id: 'slot-d-see-9a', questionNumber: '9.a', moduleId: 5, marks: 10, bloomsLevel: 'L4 - Analyze', courseOutcome: 'CO4', questionType: 'Clustering', isOrAlternative: false, orGroup: 'Group-5' },
      { id: 'slot-d-see-9b', questionNumber: '9.b', moduleId: 5, marks: 10, bloomsLevel: 'L4 - Analyze', courseOutcome: 'CO4', questionType: 'Clustering', isOrAlternative: false, orGroup: 'Group-5' },
      { id: 'slot-d-see-10a', questionNumber: '10.a', moduleId: 5, marks: 10, bloomsLevel: 'L4 - Analyze', courseOutcome: 'CO4', questionType: 'Clustering', isOrAlternative: true, orGroup: 'Group-5' },
      { id: 'slot-d-see-10b', questionNumber: '10.b', moduleId: 5, marks: 10, bloomsLevel: 'L4 - Analyze', courseOutcome: 'CO4', questionType: 'Clustering', isOrAlternative: true, orGroup: 'Group-5' },
    ],
  },

  // EDA CIE
  {
    id: 'bp-eda-cie',
    type: 'CIE',
    examType: 'CIE',
    subjectId: 'subj-eda',
    subjectCode: '25MCA303',
    subjectName: 'EDA',
    semester: 3,
    academicYear: '2026-2027',
    name: 'EDA CIE Examination Pattern (50 Marks)',
    totalMarks: 50,
    maximumMarks: 50,
    durationMinutes: 90,
    totalFullQuestions: 4,
    questionsToAnswer: 2,
    numberOfOrPairs: 2,
    marksPerFullQuestion: 25,
    subQuestionDistribution: [10, 10, 5],
    instructions: [
      'Answer any TWO full questions choosing ONE question from each OR pair.',
      'All questions carry equal marks of 25 each.',
    ],
    slots: [
      { id: 'slot-e-1a', questionNumber: '1.a', moduleId: 1, marks: 10, bloomsLevel: 'L2 - Understand', courseOutcome: 'CO1', questionType: 'Descriptive', isOrAlternative: false, orGroup: 'Group-1' },
      { id: 'slot-e-1b', questionNumber: '1.b', moduleId: 1, marks: 10, bloomsLevel: 'L2 - Understand', courseOutcome: 'CO1', questionType: 'Descriptive', isOrAlternative: false, orGroup: 'Group-1' },
      { id: 'slot-e-1c', questionNumber: '1.c', moduleId: 1, marks: 5, bloomsLevel: 'L2 - Understand', courseOutcome: 'CO1', questionType: 'Descriptive', isOrAlternative: false, orGroup: 'Group-1' },
      { id: 'slot-e-2a', questionNumber: '2.a', moduleId: 2, marks: 10, bloomsLevel: 'L3 - Apply', courseOutcome: 'CO2', questionType: 'Analytical', isOrAlternative: true, orGroup: 'Group-1' },
      { id: 'slot-e-2b', questionNumber: '2.b', moduleId: 2, marks: 10, bloomsLevel: 'L3 - Apply', courseOutcome: 'CO2', questionType: 'Analytical', isOrAlternative: true, orGroup: 'Group-1' },
      { id: 'slot-e-2c', questionNumber: '2.c', moduleId: 2, marks: 5, bloomsLevel: 'L3 - Apply', courseOutcome: 'CO2', questionType: 'Analytical', isOrAlternative: true, orGroup: 'Group-1' },
      { id: 'slot-e-3a', questionNumber: '3.a', moduleId: 3, marks: 10, bloomsLevel: 'L4 - Analyze', courseOutcome: 'CO3', questionType: 'Reduction', isOrAlternative: false, orGroup: 'Group-2' },
      { id: 'slot-e-3b', questionNumber: '3.b', moduleId: 3, marks: 10, bloomsLevel: 'L4 - Analyze', courseOutcome: 'CO3', questionType: 'Reduction', isOrAlternative: false, orGroup: 'Group-2' },
      { id: 'slot-e-3c', questionNumber: '3.c', moduleId: 3, marks: 5, bloomsLevel: 'L4 - Analyze', courseOutcome: 'CO3', questionType: 'Reduction', isOrAlternative: false, orGroup: 'Group-2' },
      { id: 'slot-e-4a', questionNumber: '4.a', moduleId: 4, marks: 10, bloomsLevel: 'L3 - Apply', courseOutcome: 'CO4', questionType: 'Hypothesis', isOrAlternative: true, orGroup: 'Group-2' },
      { id: 'slot-e-4b', questionNumber: '4.b', moduleId: 4, marks: 10, bloomsLevel: 'L3 - Apply', courseOutcome: 'CO4', questionType: 'Hypothesis', isOrAlternative: true, orGroup: 'Group-2' },
      { id: 'slot-e-4c', questionNumber: '4.c', moduleId: 4, marks: 5, bloomsLevel: 'L3 - Apply', courseOutcome: 'CO4', questionType: 'Hypothesis', isOrAlternative: true, orGroup: 'Group-2' },
    ],
  },

  // EDA SEE
  {
    id: 'bp-eda-see',
    type: 'SEE',
    examType: 'SEE',
    subjectId: 'subj-eda',
    subjectCode: '25MCA303',
    subjectName: 'EDA',
    semester: 3,
    academicYear: '2026-2027',
    name: 'EDA SEE Examination Pattern (100 Marks)',
    totalMarks: 100,
    maximumMarks: 100,
    durationMinutes: 180,
    totalFullQuestions: 10,
    questionsToAnswer: 5,
    numberOfOrPairs: 5,
    marksPerFullQuestion: 20,
    subQuestionDistribution: [10, 10],
    instructions: [
      'Answer FIVE FULL Questions, choosing ONE full question from each module.',
      'All full questions carry equal marks of 20.',
    ],
    slots: [
      { id: 'slot-e-see-1a', questionNumber: '1.a', moduleId: 1, marks: 10, bloomsLevel: 'L2 - Understand', courseOutcome: 'CO1', questionType: 'Descriptive', isOrAlternative: false, orGroup: 'Group-1' },
      { id: 'slot-e-see-1b', questionNumber: '1.b', moduleId: 1, marks: 10, bloomsLevel: 'L2 - Understand', courseOutcome: 'CO1', questionType: 'Descriptive', isOrAlternative: false, orGroup: 'Group-1' },
      { id: 'slot-e-see-2a', questionNumber: '2.a', moduleId: 1, marks: 10, bloomsLevel: 'L2 - Understand', courseOutcome: 'CO1', questionType: 'Descriptive', isOrAlternative: true, orGroup: 'Group-1' },
      { id: 'slot-e-see-2b', questionNumber: '2.b', moduleId: 1, marks: 10, bloomsLevel: 'L2 - Understand', courseOutcome: 'CO1', questionType: 'Descriptive', isOrAlternative: true, orGroup: 'Group-1' },
      { id: 'slot-e-see-3a', questionNumber: '3.a', moduleId: 2, marks: 10, bloomsLevel: 'L3 - Apply', courseOutcome: 'CO2', questionType: 'Analytical', isOrAlternative: false, orGroup: 'Group-2' },
      { id: 'slot-e-see-3b', questionNumber: '3.b', moduleId: 2, marks: 10, bloomsLevel: 'L3 - Apply', courseOutcome: 'CO2', questionType: 'Analytical', isOrAlternative: false, orGroup: 'Group-2' },
      { id: 'slot-e-see-4a', questionNumber: '4.a', moduleId: 2, marks: 10, bloomsLevel: 'L3 - Apply', courseOutcome: 'CO2', questionType: 'Analytical', isOrAlternative: true, orGroup: 'Group-2' },
      { id: 'slot-e-see-4b', questionNumber: '4.b', moduleId: 2, marks: 10, bloomsLevel: 'L3 - Apply', courseOutcome: 'CO2', questionType: 'Analytical', isOrAlternative: true, orGroup: 'Group-2' },
      { id: 'slot-e-see-5a', questionNumber: '5.a', moduleId: 3, marks: 10, bloomsLevel: 'L4 - Analyze', courseOutcome: 'CO3', questionType: 'Reduction', isOrAlternative: false, orGroup: 'Group-3' },
      { id: 'slot-e-see-5b', questionNumber: '5.b', moduleId: 3, marks: 10, bloomsLevel: 'L4 - Analyze', courseOutcome: 'CO3', questionType: 'Reduction', isOrAlternative: false, orGroup: 'Group-3' },
      { id: 'slot-e-see-6a', questionNumber: '6.a', moduleId: 3, marks: 10, bloomsLevel: 'L4 - Analyze', courseOutcome: 'CO3', questionType: 'Reduction', isOrAlternative: true, orGroup: 'Group-3' },
      { id: 'slot-e-see-6b', questionNumber: '6.b', moduleId: 3, marks: 10, bloomsLevel: 'L4 - Analyze', courseOutcome: 'CO3', questionType: 'Reduction', isOrAlternative: true, orGroup: 'Group-3' },
      { id: 'slot-e-see-7a', questionNumber: '7.a', moduleId: 4, marks: 10, bloomsLevel: 'L3 - Apply', courseOutcome: 'CO4', questionType: 'Hypothesis', isOrAlternative: false, orGroup: 'Group-4' },
      { id: 'slot-e-see-7b', questionNumber: '7.b', moduleId: 4, marks: 10, bloomsLevel: 'L3 - Apply', courseOutcome: 'CO4', questionType: 'Hypothesis', isOrAlternative: false, orGroup: 'Group-4' },
      { id: 'slot-e-see-8a', questionNumber: '8.a', moduleId: 4, marks: 10, bloomsLevel: 'L3 - Apply', courseOutcome: 'CO4', questionType: 'Hypothesis', isOrAlternative: true, orGroup: 'Group-4' },
      { id: 'slot-e-see-8b', questionNumber: '8.b', moduleId: 4, marks: 10, bloomsLevel: 'L3 - Apply', courseOutcome: 'CO4', questionType: 'Hypothesis', isOrAlternative: true, orGroup: 'Group-4' },
      { id: 'slot-e-see-9a', questionNumber: '9.a', moduleId: 5, marks: 10, bloomsLevel: 'L4 - Analyze', courseOutcome: 'CO4', questionType: 'Visuals', isOrAlternative: false, orGroup: 'Group-5' },
      { id: 'slot-e-see-9b', questionNumber: '9.b', moduleId: 5, marks: 10, bloomsLevel: 'L4 - Analyze', courseOutcome: 'CO4', questionType: 'Visuals', isOrAlternative: false, orGroup: 'Group-5' },
      { id: 'slot-e-see-10a', questionNumber: '10.a', moduleId: 5, marks: 10, bloomsLevel: 'L4 - Analyze', courseOutcome: 'CO4', questionType: 'Visuals', isOrAlternative: true, orGroup: 'Group-5' },
      { id: 'slot-e-see-10b', questionNumber: '10.b', moduleId: 5, marks: 10, bloomsLevel: 'L4 - Analyze', courseOutcome: 'CO4', questionType: 'Visuals', isOrAlternative: true, orGroup: 'Group-5' },
    ],
  },
];

export const INITIAL_PROMOTION_HISTORY: StudentPromotionRecord[] = [];
