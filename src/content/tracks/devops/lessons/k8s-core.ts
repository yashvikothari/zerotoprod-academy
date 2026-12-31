import type { Lesson } from '../../../schema';
import { k8sCoreSummary } from '../summaries';

export const k8sCore: Lesson = {
  ...k8sCoreSummary,

  mentalModel: {
    headline:
      'You tell Kubernetes what you want. Controllers keep comparing that with what is running and fix the difference, forever.',
    body: [
      {
        type: 'p',
        text: 'Running catalog-svc on one server means you restart it when it crashes and move it when the server dies. [[kubernetes|Kubernetes]] does this for you across many machines (nodes). You write a manifest saying "3 copies of this image", and a [[reconciliation|reconciliation loop]] makes it true. Delete a copy and another appears seconds later.',
      },
      {
        type: 'p',
        text: 'The unit it runs is a [[k8s-pod|pod]]: one or more containers sharing an IP, taken from the pod network 10.60.4.0/22. Pods are cattle, not pets: they get replaced, and their IPs change. A [[k8s-deployment|Deployment]] keeps the right number of them alive from a template and replaces them gradually when the template changes. The scheduler places each pod on a node with enough unreserved CPU, based on its [[resource-requests|requests]].',
      },
      {
        type: 'p',
        text: 'Since pod IPs change, nothing should call a pod directly. A [[k8s-service|Service]] gives a stable name and IP and forwards to whichever pods match its [[label-selector|label selector]] (for example `app=catalog`) and pass their [[readiness-probe|readiness probe]]. Those pods are its endpoints.',
      },
      {
        type: 'p',
        text: 'From the internet, an [[k8s-ingress|Ingress]] routes requests by host and path. A request from 198.51.100.42 to shop.shopstack.example/catalog reaches the ingress controller on 203.0.113.20, which forwards it to the catalog-svc Service, which picks a ready pod.',
      },
      {
        type: 'callout',
        tone: 'warn',
        title: 'Labels are the glue, and typos break it silently',
        text: 'If the Service selector says app=catalog and the pods say app=catalogue, everything looks healthy and every request fails with 503. Always check the endpoints.',
      },
    ],
  },

  diagram: {
    kind: 'flow',
    title: 'A request from the internet to a pod',
    description:
      'A client at 198.51.100.42 sends GET /catalog with Host shop.shopstack.example to the ingress at 203.0.113.20. The Ingress rule routes it to the catalog-svc Service, whose selector app=catalog lists three Ready pods. The Service forwards to one pod on port 8080.',
    nodes: [
      { id: 'client', label: 'client', sublabel: '198.51.100.42', row: 0, col: 0, kind: 'actor' },
      {
        id: 'ingress',
        label: 'Ingress',
        sublabel: '203.0.113.20 /catalog',
        row: 0,
        col: 1,
        kind: 'process',
      },
      {
        id: 'svc',
        label: 'Service catalog-svc',
        sublabel: 'selector app=catalog',
        row: 0,
        col: 2,
        kind: 'service',
      },
      {
        id: 'pods',
        label: '3 Ready pods',
        sublabel: '10.60.4.x:8080',
        row: 1,
        col: 2,
        kind: 'data',
      },
      {
        id: 'deploy',
        label: 'Deployment',
        sublabel: 'replicas: 3',
        row: 1,
        col: 1,
        kind: 'process',
      },
    ],
    edges: [
      { from: 'client', to: 'ingress', label: 'HTTPS', step: 1 },
      { from: 'ingress', to: 'svc', label: 'host + path', step: 2 },
      { from: 'svc', to: 'pods', label: 'endpoints', step: 3 },
      { from: 'deploy', to: 'pods', label: 'keeps 3 alive', step: 4 },
    ],
    steps: [
      { step: 1, text: 'The request arrives at the public ingress address.' },
      { step: 2, text: 'The Ingress rule matches the host and path and picks the Service.' },
      { step: 3, text: 'The Service forwards to one Ready pod whose labels match its selector.' },
      {
        step: 4,
        text: 'Meanwhile the Deployment controller keeps three pods running, replacing any that die.',
      },
    ],
  },

  widget: {
    widgetId: 'cluster-visualizer',
    intro: [
      {
        type: 'p',
        text: 'A three-node cluster running catalog-svc. Change the manifests on the left, press Step (or Play) to let the controllers react, and send a request to see where it goes.',
      },
    ],
    tasks: [
      'Send a request. Then delete a pod and step a few times. What does the Deployment do?',
      'Change the Service selector to catalogue and send a request. Why 503?',
      'Set the image tag to v9-typo and step. Why do the old pods keep serving?',
      'Set replicas to 8 and CPU request to 1000m. Why are some pods Pending?',
      'Change targetPort to 80. What does the request return now?',
    ],
  },

  trap: {
    title: 'Green dashboards, 100% errors: the selector typo',
    scenario: [
      {
        type: 'p',
        text: 'A refactor renames the pod label from `app: catalog` to `app: catalog-api` in the Deployment, but the Service still selects `app: catalog`.',
      },
    ],
    symptom: [
      {
        type: 'p',
        text: 'All pods are Running and Ready. The Deployment shows 3/3. Every request to /catalog returns 503 from the ingress.',
      },
      {
        type: 'code',
        lang: 'bash',
        code: '$ kubectl get endpoints catalog-svc\nNAME          ENDPOINTS   AGE\ncatalog-svc   <none>      41d',
        caption: 'The Service has nobody to send traffic to.',
      },
    ],
    rootCause: [
      {
        type: 'p',
        text: 'A [[k8s-service|Service]] finds pods only through its [[label-selector|selector]]. No pod has `app=catalog` any more, so the endpoint list is empty, while every pod-level health check stays green.',
      },
    ],
    fix: [
      {
        type: 'code',
        lang: 'bash',
        code: 'kubectl get pods --show-labels -l app=catalog-api\nkubectl patch service catalog-svc -p \'{"spec":{"selector":{"app":"catalog-api"}}}\'\nkubectl get endpoints catalog-svc',
        caption: 'Point the selector at the real label, then confirm endpoints appear.',
      },
    ],
    prevention: [
      {
        type: 'list',
        items: [
          'Keep the Deployment and its Service in the same chart so labels come from one value.',
          'Alert on Services with zero endpoints, not only on pod health.',
          'Add a synthetic request (smoke test) after each deploy that goes through the Ingress.',
        ],
      },
    ],
  },

  quickCheck: [
    {
      id: 'q1-reconcile',
      type: 'single',
      prompt: [
        {
          type: 'p',
          text: 'A Deployment says replicas: 3. You delete one of its pods. What happens?',
        },
      ],
      options: [
        { id: 'a', text: 'Two pods keep running until someone scales back up.' },
        { id: 'b', text: 'The controller sees 2 instead of 3 and creates a new pod.' },
        { id: 'c', text: 'The Deployment is deleted too.' },
      ],
      correct: 'b',
      hints: [
        'Desired state did not change; actual state did.',
        'Controllers act on the difference between the two.',
        'It recreates what is missing.',
      ],
      explanation: [
        {
          type: 'p',
          text: 'The Deployment still wants 3, sees 2, and creates a replacement. That reconciliation is what makes Kubernetes self-healing.',
        },
      ],
    },
    {
      id: 'q2-no-endpoints',
      type: 'single',
      prompt: [
        {
          type: 'p',
          text: 'All pods are Ready, yet the Service has no endpoints. What is the most likely cause?',
        },
      ],
      options: [
        { id: 'a', text: "The Service selector does not match the pods' labels." },
        { id: 'b', text: 'The nodes are out of CPU.' },
        { id: 'c', text: 'The image tag does not exist.' },
      ],
      correct: 'a',
      hints: [
        'Endpoints are pods that are Ready and selected.',
        'The pods are Ready, so the other condition is failing.',
        'Compare spec.selector with the pod labels.',
      ],
      explanation: [
        {
          type: 'p',
          text: 'Endpoints need both readiness and a matching selector. With Ready pods and no endpoints, the selector and labels disagree. CPU shortage would leave pods Pending; a bad tag would cause ImagePullBackOff.',
        },
      ],
    },
    {
      id: 'q3-pending',
      type: 'single',
      prompt: [
        {
          type: 'p',
          text: 'Each node has 1,700m of CPU free for apps. Each pod requests 1,000m. With 3 nodes and replicas: 5, how many pods stay Pending?',
        },
      ],
      options: [
        { id: 'a', text: '0' },
        { id: 'b', text: '2' },
        { id: 'c', text: '3' },
      ],
      correct: 'b',
      hints: [
        'The scheduler counts requests, not actual use.',
        'How many 1,000m pods fit into 1,700m?',
        'One per node: 3 fit, so 5 - 3 remain.',
      ],
      explanation: [
        {
          type: 'p',
          text: 'Only one 1,000m pod fits per node (a second would need 2,000m), so 3 run and 2 stay Pending with "Insufficient cpu".',
        },
      ],
    },
    {
      id: 'q4-request-path',
      type: 'order',
      prompt: [
        {
          type: 'p',
          text: 'Put the hops of a request to shop.shopstack.example/catalog in order.',
        },
      ],
      items: [
        { id: 'pod', text: 'A Ready pod on port 8080' },
        { id: 'svc', text: 'Service catalog-svc' },
        { id: 'client', text: 'Client at 198.51.100.42' },
        { id: 'ingress', text: 'Ingress controller at 203.0.113.20' },
      ],
      correctOrder: ['client', 'ingress', 'svc', 'pod'],
      hints: [
        'Start outside the cluster.',
        'The Ingress routes by host and path to a Service.',
        'Client, Ingress, Service, pod.',
      ],
      explanation: [
        {
          type: 'p',
          text: 'The client reaches the Ingress on the public address, the Ingress forwards to the Service, and the Service forwards to one of its endpoints.',
        },
      ],
    },
  ],

  glossaryTerms: [
    'kubernetes',
    'reconciliation',
    'k8s-pod',
    'k8s-deployment',
    'resource-requests',
    'label-selector',
    'k8s-service',
    'readiness-probe',
    'k8s-ingress',
  ],
};
