## 1. 架构设计

```mermaid
graph TD
    A[用户浏览器] --> B[React前端应用]
    B --> C[后端API服务]
    C --> D[Supabase数据库]
    C --> E[股票数据API]
    C --> F[AI分析服务]
    
    subgraph "前端层"
        B
    end
    
    subgraph "服务层"
        C
        F
    end
    
    subgraph "数据层"
        D
        E
    end
```

## 2. 技术描述

- **前端**: React@18 + TypeScript + TailwindCSS@3 + Recharts + Vite
- **初始化工具**: vite-init
- **后端**: Node.js@18 + Express@4 + TypeScript
- **数据库**: Supabase (PostgreSQL)
- **数据抓取**: Puppeteer + 股票数据API接口
- **AI分析**: Python机器学习服务 (TensorFlow)

## 3. 路由定义

| 路由 | 用途 |
|------|------|
| / | 首页，搜索界面 |
| /stock/:code | 股票分析结果页 |
| /profile | 个人中心 |
| /login | 用户登录 |
| /register | 用户注册 |
| /history | 查询历史 |

## 4. API定义

### 4.1 股票数据API

**获取股票基本信息**
```
GET /api/stock/:code/info
```

响应参数：
| 参数名 | 参数类型 | 描述 |
|--------|----------|------|
| code | string | 股票代码 |
| name | string | 股票名称 |
| current_price | number | 当前价格 |
| change_percent | number | 涨跌幅百分比 |
| volume | number | 成交量 |
| market_cap | number | 市值 |

**获取股票历史数据**
```
GET /api/stock/:code/history
```

查询参数：
| 参数名 | 参数类型 | 是否必需 | 描述 |
|--------|----------|----------|------|
| period | string | false | 时间周期，默认3年 |
| interval | string | false | 数据间隔，默认日线 |

响应参数：
| 参数名 | 参数类型 | 描述 |
|--------|----------|------|
| timestamp | number[] | 时间戳数组 |
| open | number[] | 开盘价数组 |
| high | number[] | 最高价数组 |
| low | number[] | 最低价数组 |
| close | number[] | 收盘价数组 |
| volume | number[] | 成交量数组 |

### 4.2 分析API

**获取AI分析建议**
```
POST /api/analysis/predict
```

请求参数：
| 参数名 | 参数类型 | 是否必需 | 描述 |
|--------|----------|----------|------|
| stock_code | string | true | 股票代码 |
| historical_data | object | true | 历史数据对象 |

响应参数：
| 参数名 | 参数类型 | 描述 |
|--------|----------|------|
| recommendation | string | 建议类型：buy/hold/sell |
| confidence | number | 置信度 0-100 |
| target_price | number | 目标价格 |
| risk_level | string | 风险等级：low/medium/high |
| analysis_summary | string | 分析摘要 |

### 4.3 用户API

**用户注册**
```
POST /api/auth/register
```

请求参数：
| 参数名 | 参数类型 | 是否必需 | 描述 |
|--------|----------|----------|------|
| email | string | true | 邮箱地址 |
| password | string | true | 密码 |
| name | string | true | 用户名 |

**用户登录**
```
POST /api/auth/login
```

请求参数：
| 参数名 | 参数类型 | 是否必需 | 描述 |
|--------|----------|----------|------|
| email | string | true | 邮箱地址 |
| password | string | true | 密码 |

## 5. 服务器架构图

```mermaid
graph TD
    A[前端请求] --> B[API网关]
    B --> C[认证中间件]
    C --> D[股票数据控制器]
    C --> E[分析控制器]
    C --> F[用户控制器]
    
    D --> G[股票数据服务]
    E --> H[AI分析服务]
    F --> I[用户服务]
    
    G --> J[外部股票API]
    H --> K[机器学习模型]
    I --> L[Supabase数据库]
    
    subgraph "控制器层"
        D
        E
        F
    end
    
    subgraph "服务层"
        G
        H
        I
    end
    
    subgraph "数据访问层"
        J
        K
        L
    end
```

## 6. 数据模型

### 6.1 数据模型定义

```mermaid
erDiagram
    USER ||--o{ SEARCH_HISTORY : creates
    USER ||--o{ FAVORITE_STOCK : bookmarks
    STOCK ||--o{ SEARCH_HISTORY : searched
    STOCK ||--o{ FAVORITE_STOCK : favorited
    STOCK ||--o{ PRICE_DATA : has
    
    USER {
        uuid id PK
        string email UK
        string password_hash
        string name
        string plan
        integer query_count
        timestamp created_at
        timestamp updated_at
    }
    
    STOCK {
        string code PK
        string name
        string market
        string industry
        decimal current_price
        decimal change_percent
        timestamp updated_at
    }
    
    PRICE_DATA {
        uuid id PK
        string stock_code FK
        timestamp date
        decimal open
        decimal high
        decimal low
        decimal close
        bigint volume
        decimal adj_close
    }
    
    SEARCH_HISTORY {
        uuid id PK
        uuid user_id FK
        string stock_code FK
        timestamp searched_at
        json analysis_result
    }
    
    FAVORITE_STOCK {
        uuid id PK
        uuid user_id FK
        string stock_code FK
        timestamp created_at
    }
```

### 6.2 数据定义语言

**用户表 (users)**
```sql
-- 创建用户表
CREATE TABLE users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    email VARCHAR(255) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    name VARCHAR(100) NOT NULL,
    plan VARCHAR(20) DEFAULT 'free' CHECK (plan IN ('free', 'premium')),
    query_count INTEGER DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 创建索引
CREATE INDEX idx_users_email ON users(email);
CREATE INDEX idx_users_plan ON users(plan);
```

**股票表 (stocks)**
```sql
-- 创建股票表
CREATE TABLE stocks (
    code VARCHAR(10) PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    market VARCHAR(20) NOT NULL,
    industry VARCHAR(100),
    current_price DECIMAL(10,2),
    change_percent DECIMAL(8,4),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 创建索引
CREATE INDEX idx_stocks_name ON stocks(name);
CREATE INDEX idx_stocks_industry ON stocks(industry);
```

**股价数据表 (price_data)**
```sql
-- 创建股价数据表
CREATE TABLE price_data (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    stock_code VARCHAR(10) REFERENCES stocks(code),
    date TIMESTAMP WITH TIME ZONE NOT NULL,
    open DECIMAL(10,2) NOT NULL,
    high DECIMAL(10,2) NOT NULL,
    low DECIMAL(10,2) NOT NULL,
    close DECIMAL(10,2) NOT NULL,
    volume BIGINT NOT NULL,
    adj_close DECIMAL(10,2),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 创建索引
CREATE INDEX idx_price_data_stock_date ON price_data(stock_code, date);
CREATE INDEX idx_price_data_date ON price_data(date DESC);
```

**搜索历史表 (search_history)**
```sql
-- 创建搜索历史表
CREATE TABLE search_history (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES users(id),
    stock_code VARCHAR(10) REFERENCES stocks(code),
    searched_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    analysis_result JSONB,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 创建索引
CREATE INDEX idx_search_history_user ON search_history(user_id);
CREATE INDEX idx_search_history_stock ON search_history(stock_code);
CREATE INDEX idx_search_history_date ON search_history(searched_at DESC);
```

**收藏股票表 (favorite_stocks)**
```sql
-- 创建收藏股票表
CREATE TABLE favorite_stocks (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES users(id),
    stock_code VARCHAR(10) REFERENCES stocks(code),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    UNIQUE(user_id, stock_code)
);

-- 创建索引
CREATE INDEX idx_favorite_user ON favorite_stocks(user_id);
```

### 6.3 Supabase权限设置

```sql
-- 基本权限设置
GRANT SELECT ON stocks TO anon;
GRANT SELECT ON price_data TO anon;
GRANT ALL PRIVILEGES ON stocks TO authenticated;
GRANT ALL PRIVILEGES ON price_data TO authenticated;
GRANT ALL PRIVILEGES ON search_history TO authenticated;
GRANT ALL PRIVILEGES ON favorite_stocks TO authenticated;

-- RLS策略（行级安全）
ALTER TABLE search_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE favorite_stocks ENABLE ROW LEVEL SECURITY;

-- 用户只能查看自己的搜索历史
CREATE POLICY user_search_history ON search_history
    FOR ALL TO authenticated
    USING (auth.uid() = user_id)
    WITH CHECK (auth.uid() = user_id);

-- 用户只能管理自己的收藏
CREATE POLICY user_favorite_stocks ON favorite_stocks
    FOR ALL TO authenticated
    USING (auth.uid() = user_id)
    WITH CHECK (auth.uid() = user_id);