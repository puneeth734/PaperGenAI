/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface SchemeStep {
  stepNumber: number;
  component: string;
  criteria: string;
  marks: number;
}

/**
 * Generates an institutional step-wise evaluation marking scheme
 * aligned with autonomous university engineering & MCA examination standards.
 */
export function generateMarkingScheme(marks: number, questionText: string, topic: string): SchemeStep[] {
  const qLower = `${questionText} ${topic}`.toLowerCase();

  if (marks >= 15) {
    return [
      {
        stepNumber: 1,
        component: 'Theoretical Framework & Core Formulations',
        criteria: 'Comprehensive definition, architectural goals, and foundational scope',
        marks: 3,
      },
      {
        stepNumber: 2,
        component: 'Architectural Schematic / Detailed Flowchart',
        criteria: 'Detailed, neatly labeled system architecture, pipeline flowchart, or schema layout',
        marks: 5,
      },
      {
        stepNumber: 3,
        component: 'Algorithmic Mechanics, Mathematical Equations & Execution',
        criteria: 'Step-by-step mathematical model, algorithmic execution trace, or code implementation',
        marks: 4,
      },
      {
        stepNumber: 4,
        component: 'Comparative Evaluation, Performance & Enterprise Case Study',
        criteria: 'Complexity analysis, performance trade-offs, and practical enterprise deployment context',
        marks: 3,
      },
    ];
  } else if (marks >= 10) {
    if (
      qLower.includes('algorithm') ||
      qLower.includes('apriori') ||
      qLower.includes('k-means') ||
      qLower.includes('dbscan') ||
      qLower.includes('fp-growth') ||
      qLower.includes('rsa') ||
      qLower.includes('cipher') ||
      qLower.includes('trace')
    ) {
      return [
        {
          stepNumber: 1,
          component: 'Algorithmic Foundations & Formulation',
          criteria: 'Clear statement of algorithmic principles, input/output specifications, and notations',
          marks: 3,
        },
        {
          stepNumber: 2,
          component: 'Step-by-Step Procedure / Tracing / Flowchart',
          criteria: 'Detailed algorithmic trace, iterative steps, mathematical calculations, or flowchart',
          marks: 4,
        },
        {
          stepNumber: 3,
          component: 'Convergence & Complexity Analysis',
          criteria: 'Time/space complexity analysis, termination conditions, limitations, or application example',
          marks: 3,
        },
      ];
    } else if (
      qLower.includes('compare') ||
      qLower.includes('differentiate') ||
      qLower.includes('contrast') ||
      qLower.includes('vs') ||
      qLower.includes('schema')
    ) {
      return [
        {
          stepNumber: 1,
          component: 'Architectural Definitions & Principles',
          criteria: 'Clear definition of each concept/paradigm and foundational goals',
          marks: 3,
        },
        {
          stepNumber: 2,
          component: 'Illustrative Schematics / Structural Diagrams',
          criteria: 'Neat diagrams, relational schemas, or architectural block layouts',
          marks: 4,
        },
        {
          stepNumber: 3,
          component: 'Comprehensive Comparison Matrix & Trade-offs',
          criteria: 'Detailed comparison table covering performance, storage, scalability, and use cases',
          marks: 3,
        },
      ];
    } else {
      return [
        {
          stepNumber: 1,
          component: 'Theoretical Framework & Concept Definition',
          criteria: 'Accurate definition, underlying mechanics, and domain significance',
          marks: 3,
        },
        {
          stepNumber: 2,
          component: 'Architectural / System Schematic Diagram',
          criteria: 'Neat labeled block diagram, system workflow, or structural interaction diagram',
          marks: 3,
        },
        {
          stepNumber: 3,
          component: 'In-Depth Analytical Explanation & Real-World Use Case',
          criteria: 'Comprehensive technical explanation of all phases with practical industry context',
          marks: 4,
        },
      ];
    }
  } else if (marks === 9) {
    return [
      {
        stepNumber: 1,
        component: 'Conceptual Definition & Formulations',
        criteria: 'Core technical definitions, mathematical relations, or architectural objectives',
        marks: 2,
      },
      {
        stepNumber: 2,
        component: 'System Diagram / Mathematical Model',
        criteria: 'Neat labeled diagram, procedural steps, or structural equations',
        marks: 3,
      },
      {
        stepNumber: 3,
        component: 'In-depth Technical Explanation & Working Steps',
        criteria: 'Analytical discussion of results, trade-offs, or real-world execution examples',
        marks: 4,
      },
    ];
  } else if (marks === 8) {
    if (qLower.includes('etl') || qLower.includes('extraction') || qLower.includes('warehouse')) {
      return [
        {
          stepNumber: 1,
          component: 'Definition of ETL & Architecture Overview',
          criteria: 'Clear technical definition of ETL pipeline and its role in data warehousing',
          marks: 1,
        },
        {
          stepNumber: 2,
          component: 'Explanation of Extraction Phase',
          criteria: 'Heterogeneous source ingestion, delta capture, and change data capture mechanisms',
          marks: 2,
        },
        {
          stepNumber: 3,
          component: 'Explanation of Transformation Phase',
          criteria: 'Data cleaning, deduplication, surrogate key generation, and aggregation logic',
          marks: 2,
        },
        {
          stepNumber: 4,
          component: 'Explanation of Loading Phase',
          criteria: 'Initial full load, incremental load, dimension/fact table population, and verification',
          marks: 2,
        },
        {
          stepNumber: 5,
          component: 'Suitable Diagram or Practical Example',
          criteria: 'Neat end-to-end ETL flow schematic or real-world enterprise example',
          marks: 1,
        },
      ];
    }
    return [
      {
        stepNumber: 1,
        component: 'Conceptual Definition & Formulations',
        criteria: 'Core technical definitions, mathematical relations, or architectural objectives',
        marks: 3,
      },
      {
        stepNumber: 2,
        component: 'Diagram / Algorithmic Procedure',
        criteria: 'Neat labeled diagram, procedural steps, or structural equations',
        marks: 3,
      },
      {
        stepNumber: 3,
        component: 'Technical Analysis & Key Insights',
        criteria: 'Analytical discussion of results, trade-offs, or real-world application examples',
        marks: 2,
      },
    ];
  } else if (marks === 7) {
    return [
      {
        stepNumber: 1,
        component: 'Core Definition & Background',
        criteria: 'Essential technical formulation, foundational goals, and distinguishing features',
        marks: 2,
      },
      {
        stepNumber: 2,
        component: 'Architectural Diagram / Formula Derivation',
        criteria: 'Neat schematic block diagram, formula derivation, or procedural execution',
        marks: 2,
      },
      {
        stepNumber: 3,
        component: 'Analytical Explanation & Working Procedure',
        criteria: 'Practical application, benefits, and technical trade-offs analysis',
        marks: 3,
      },
    ];
  } else if (marks === 6) {
    return [
      {
        stepNumber: 1,
        component: 'Definition & Core Principles',
        criteria: 'Essential technical formulation, objectives, and distinguishing characteristics',
        marks: 2,
      },
      {
        stepNumber: 2,
        component: 'Illustrative Diagram / Equations',
        criteria: 'Neat schematic diagram, formula derivation, or procedural execution',
        marks: 2,
      },
      {
        stepNumber: 3,
        component: 'Evaluation & Enterprise Application',
        criteria: 'Practical application, benefits, or numerical verification',
        marks: 2,
      },
    ];
  } else if (marks === 5) {
    return [
      {
        stepNumber: 1,
        component: 'Core Concept Definition & Overview',
        criteria: 'Accurate technical definition, objectives, and foundational points',
        marks: 2,
      },
      {
        stepNumber: 2,
        component: 'Detailed Mechanics / Diagram / Example',
        criteria: 'Labeled diagram, mathematical equation, algorithm logic, or illustrative code snippet',
        marks: 3,
      },
    ];
  } else {
    const half = Math.max(1, Math.floor(marks / 2));
    return [
      {
        stepNumber: 1,
        component: 'Part I: Conceptual Formulation',
        criteria: 'Precise technical definition and background overview',
        marks: half,
      },
      {
        stepNumber: 2,
        component: 'Part II: Detailed Explanation',
        criteria: 'Mechanism, diagram, key formulas, or code verification',
        marks: marks - half,
      },
    ];
  }
}
