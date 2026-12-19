export type Cell = string | number | null;
export interface TableDefinition { name: string; description: string; columns: string[]; fields: string[]; rows: Cell[][]; }
export const TABLES: TableDefinition[] = [
  {name:'departments', description:'One row per department',columns:['id','name','location'],fields:['INTEGER PRIMARY KEY','TEXT NOT NULL UNIQUE','TEXT NOT NULL'],rows:[[1,'Engineering','Kolkata'],[2,'HR','Kolkata'],[3,'Sales','Bengaluru'],[4,'Finance','Mumbai'],[5,'Research','Pune']]},
  {name:'employees', description:'Employees, salaries, supervisors and optional bonuses',columns:['id','name','department_id','salary','hire_date','manager_id','bonus'],fields:['INTEGER PRIMARY KEY','TEXT NOT NULL','INTEGER REFERENCES departments(id)','INTEGER NOT NULL CHECK(salary >= 0)','TEXT NOT NULL','INTEGER REFERENCES employees(id)','INTEGER'],rows:[[1,'Aarav',1,90000,'2022-01-15',null,12000],[2,'Ananya',1,65000,'2023-06-01',1,5000],[3,'Riya',2,55000,'2024-02-20',null,null],[4,'Kabir',3,72000,'2022-09-05',null,8000],[5,'Meera',1,65000,'2024-11-15',1,null],[6,'Dev',3,48000,'2025-01-10',4,0],[7,'Isha',4,80000,'2023-03-12',null,6000],[8,'Neel',null,42000,'2025-05-25',null,null],[9,'Arjun',2,55000,'2024-04-03',3,2500],[10,'Sara',4,60000,'2025-02-14',7,null]]},
  {name:'customers',description:'One row per customer',columns:['id','name','city','joined_on'],fields:['INTEGER PRIMARY KEY','TEXT NOT NULL','TEXT NOT NULL','TEXT NOT NULL'],rows:[[1,'Sana','Kolkata','2024-01-10'],[2,'Vikram','Mumbai','2024-02-12'],[3,'Rohan','Kolkata','2024-03-15'],[4,'Priya','Pune','2024-07-01'],[5,'Tina','Bengaluru','2025-01-05'],[6,'Aman','Kolkata','2025-02-11']]},
  {name:'products',description:'Product catalogue with current unit price',columns:['id','name','category','price'],fields:['INTEGER PRIMARY KEY','TEXT NOT NULL','TEXT NOT NULL','INTEGER NOT NULL CHECK(price >= 0)'],rows:[[1,'Keyboard','Electronics',2200],[2,'Mouse','Electronics',900],[3,'Notebook','Stationery',120],[4,'Pen','Stationery',40],[5,'Headphones','Electronics',3200],[6,'Backpack','Accessories',1500],[7,'Bottle','Accessories',350]]},
  {name:'orders',description:'Orders, customer IDs, dates and fulfillment status',columns:['id','customer_id','ordered_on','status'],fields:['INTEGER PRIMARY KEY','INTEGER NOT NULL REFERENCES customers(id)','TEXT NOT NULL',"TEXT NOT NULL CHECK(status IN ('completed','pending','cancelled'))"],rows:[[101,1,'2025-01-05','completed'],[102,2,'2025-01-18','completed'],[103,1,'2025-02-03','completed'],[104,3,'2025-02-16','pending'],[105,4,'2025-02-22','cancelled'],[106,2,'2025-03-01','completed'],[107,5,'2025-03-04','completed'],[108,3,'2025-03-12','completed'],[109,1,'2025-03-27','pending']]},
  {name:'order_items',description:'Order lines; price is the price when ordered',columns:['order_id','product_id','quantity','unit_price'],fields:['INTEGER NOT NULL REFERENCES orders(id)','INTEGER NOT NULL REFERENCES products(id)','INTEGER NOT NULL CHECK(quantity > 0)','INTEGER NOT NULL CHECK(unit_price >= 0)'],rows:[[101,1,1,2200],[101,2,2,900],[102,3,5,120],[102,4,10,40],[103,5,1,3100],[103,2,1,900],[104,6,1,1500],[105,1,1,2200],[106,1,2,2100],[106,3,3,120],[107,5,2,3200],[108,2,3,900],[108,4,5,40],[109,6,1,1450]]},
  {name:'projects',description:'Projects owned by departments',columns:['id','name','department_id'],fields:['INTEGER PRIMARY KEY','TEXT NOT NULL','INTEGER NOT NULL REFERENCES departments(id)'],rows:[[1,'Portal',1],[2,'Hiring',2],[3,'Campaign',3],[4,'Audit',4],[5,'Prototype',5]]},
  {name:'assignments',description:'Many-to-many employee/project relationships',columns:['employee_id','project_id','hours'],fields:['INTEGER NOT NULL REFERENCES employees(id)','INTEGER NOT NULL REFERENCES projects(id)','INTEGER NOT NULL CHECK(hours >= 0)'],rows:[[1,1,30],[2,1,20],[2,2,5],[3,2,25],[4,3,18],[5,1,12],[7,4,22],[9,2,10]]},
];
const quote = (value:Cell) => value===null?'NULL':typeof value==='number'?String(value):"'" + value.replace(/'/g,"''") + "'";
const extraKeys:Record<string,string>={order_items:', PRIMARY KEY(order_id, product_id)',assignments:', PRIMARY KEY(employee_id, project_id)'};
export function tableRows(table:TableDefinition, variant=0):Cell[][] {
  const rows=table.rows.map(r=>[...r]);
  if(!variant)return rows;
  switch(table.name){
    case 'employees':
      rows.forEach((r,i)=>{r[3]=Number(r[3])+[4000,-3000,2000,5000,-1000,4000,-5000,6000,2000,-2000][i];});
      rows.push([11,'Zoya',3,61000,'2025-06-12',4,null]); break;
    case 'customers': rows.push([7,'Nikhil','Pune','2025-03-01']); break;
    case 'products': rows[1][3]=1100; rows.push([8,'Desk Lamp','Electronics',1750]); break;
    case 'orders': rows[3][3]='completed'; rows.push([110,7,'2025-03-28','completed']); break;
    case 'order_items': rows[1][2]=3; rows.push([110,8,2,1750]); break;
    case 'assignments': rows.push([11,3,14]); break;
  }
  return rows;
}
export function seedSql(variant=0):string {
  return 'PRAGMA foreign_keys=ON;\n'+TABLES.map(t=>{
    const schema=t.columns.map((c,i)=>c+' '+t.fields[i]).join(', ')+ (extraKeys[t.name]||'');
    return 'CREATE TABLE '+t.name+'('+schema+');\nINSERT INTO '+t.name+' VALUES '+tableRows(t,variant).map(row=>'('+row.map(quote).join(',')+')').join(',')+';';
  }).join('\n');
}
export const RELATIONSHIPS = [
  ['departments','id','employees','department_id','1 : many'],
  ['employees','id','employees','manager_id','1 : many'],
  ['customers','id','orders','customer_id','1 : many'],
  ['orders','id','order_items','order_id','1 : many'],
  ['products','id','order_items','product_id','1 : many'],
  ['employees','id','assignments','employee_id','1 : many'],
  ['projects','id','assignments','project_id','1 : many'],
] as const;
