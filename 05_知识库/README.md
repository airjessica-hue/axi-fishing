# 阿汐钓鱼知识库（KB）

目标：让阿汐回答“这片水怎么钓”时，有**可追溯、可校验、会过期**的事实，而不是模型记忆。

## 目录
- `schema.json` 事实字段
- `taxonomy.md` 实体与关系
- `facts/*.json` 事实条目
- `validate_kb.py` 入库校验
- `../00_产品与规则/25_钓鱼知识库与RAG.md` 架构、校验、更新、RAG

## 一条事实的最低要求
1. 一句话 claim，能被来源原文支持
2. 来源 tier + 标题（T1/T2 必须有 URL）
3. 适用范围 geo / season
4. confidence、ttl_days、status、version

## 来源分级
- T1 官方/法规/科研（农业农村部、地方禁渔通告、FishBase、IUCN）
- T2 专业媒体/协会/厂商技术手册
- T3 钓友实测/UGC（需 3 条独立来源）
- T4 模型生成（只能做候选，不能单独入库）

## 命令
```bash
python3 validate_kb.py
```
校验不过，不允许进 RAG 索引。
