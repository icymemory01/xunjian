<script>
	/** @type {{ data: any }} */
	let { data } = $props();
	let messages = $state([]);
	let input = $state('');
	let loading = $state(false);
	let error = $state('');
	let bidText = $state('');
	let bidResult = $state(null);
	let bidError = $state('');
	let bidLoading = $state(false);

	async function send() {
		const question = input.trim();
		if (!question || loading) return;
		error = '';
		const history = messages.map((item) => ({ role: item.role, content: item.content }));
		messages = [...messages, { role: 'user', content: question }];
		input = '';
		loading = true;
		try {
			const response = await fetch('/api/ai/chat', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ message: question, history }) });
			const payload = await response.json();
			if (!payload.ok) throw new Error(payload.error || 'AI 服务暂时不可用。');
			messages = [...messages, { role: 'assistant', content: payload.reply }];
		} catch (err) {
			error = err?.message || 'AI 服务暂时不可用。';
		} finally {
			loading = false;
		}
	}

	async function parseBid() {
		if (!bidText.trim() || bidLoading) return;
		bidError = '';
		bidResult = null;
		bidLoading = true;
		try {
			const response = await fetch('/api/ai/parse-bid', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text: bidText }) });
			const payload = await response.json();
			if (!payload.ok) throw new Error(payload.error || '解析失败。');
			bidResult = payload.result;
		} catch (err) {
			bidError = err?.message || '解析失败。';
		} finally {
			bidLoading = false;
		}
	}
</script>

<svelte:head><title>AI 小寻 · 寻建</title></svelte:head>

<div class="container page-wrap">
	<div class="page-headline">
		<div>
			<div class="eyebrow">AI ASSISTANT</div>
			<h1>寻建小寻</h1>
			<p>询问平台规则、审核材料、企业工作区和急售规则；也可以粘贴招标文本，让 AI 抽取项目与材料信息。</p>
		</div>
		<span class="tag {data.ai.mode === 'llm' ? 'green' : 'orange'}">{data.ai.mode === 'llm' ? 'AI 已连接 · ' + data.ai.model : 'AI 未配置'}</span>
	</div>

	<div class="card-grid two" style="align-items:start">
		<div class="form-card">
			<h2 style="margin:0 0 10px;font-family:'Microsoft YaHei',sans-serif;font-size:18px">对话</h2>
			{#if data.ai.mode !== 'llm'}<div class="notice">服务端尚未配置 AI Key，当前不能对话。</div>{/if}
			{#if error}<div class="flash error">{error}</div>{/if}
			<div class="material-list" style="max-height:420px;overflow:auto;margin-bottom:12px">
				{#each messages as message}
					<div class="material-item" style={message.role === 'assistant' ? 'align-items:flex-start' : ''}>
						<div style="flex:1"><strong>{message.role === 'assistant' ? '寻建小寻' : '你'}</strong><p style="margin:6px 0 0;white-space:pre-wrap;font-size:12px;line-height:1.8">{message.content}</p></div>
					</div>
				{:else}
					<div class="empty" style="padding:18px">可以问：怎么发布项目？企业审核要准备什么？急售货和常规货有什么区别？</div>
				{/each}
				{#if loading}<div class="notice">寻建小寻正在思考…</div>{/if}
			</div>
			<form onsubmit={(event) => { event.preventDefault(); send(); }} class="form-grid" style="grid-template-columns:1fr">
				<label class="form-field"><span>你的问题</span><textarea bind:value={input} rows="3" placeholder="输入问题，最多 2000 字"></textarea></label>
				<div class="form-actions" style="justify-content:flex-start"><button class="btn btn-primary btn-sm" type="submit" disabled={loading || data.ai.mode !== 'llm'}>发送</button><button class="btn btn-ghost btn-sm" type="button" onclick={() => { messages = []; error = ''; }}>清空对话</button></div>
			</form>
		</div>

		<div class="form-card">
			<h2 style="margin:0 0 10px;font-family:'Microsoft YaHei',sans-serif;font-size:18px">招标文本解析</h2>
			<p style="margin:0 0 10px;color:var(--muted);font-size:11px;line-height:1.7">粘贴招标公告正文，抽取项目名称、城市、阶段、预算和材料清单。解析结果仅作辅助，需人工核对。</p>
			{#if bidError}<div class="flash error">{bidError}</div>{/if}
			<form onsubmit={(event) => { event.preventDefault(); parseBid(); }} class="form-grid" style="grid-template-columns:1fr">
				<label class="form-field"><span>招标文本</span><textarea bind:value={bidText} rows="8" placeholder="粘贴公告正文"></textarea></label>
				<div class="form-actions" style="justify-content:flex-start"><button class="btn btn-primary btn-sm" type="submit" disabled={bidLoading || data.ai.mode !== 'llm'}>{bidLoading ? '解析中…' : '解析文本'}</button></div>
			</form>
			{#if bidResult}<div class="notice blue" style="margin-top:12px"><strong>解析结果</strong><pre style="white-space:pre-wrap;font-size:11px;margin:8px 0 0">{JSON.stringify(bidResult, null, 2)}</pre></div>{/if}
		</div>
	</div>
</div>
