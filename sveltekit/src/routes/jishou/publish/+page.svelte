<script>
	/** @type {{ form?: any, data: any }} */
	let { form, data } = $props();
	const values = $derived(form?.values || {});
	const prefix = $derived(data.jishouPrefix || '');
	const scenes = ['自建房', '临时设施', '临时围挡', '垫层', '非受力构件', '次要构件'];
	const storageOptions = ['3个月内', '3-6个月', '6-12个月', '1年以上'];
	const rustOptions = ['无明显锈', '轻微浮锈', '局部锈蚀', '明显锈蚀'];
</script>

<svelte:head><title>发布急售 · 寻建急售专区</title></svelte:head>

<div class="container page-wrap">
	<div class="page-headline">
		<div>
			<div class="eyebrow">PUBLISH CLEARANCE</div>
			<h1>发布急售货源</h1>
			<p>只发布钢材尾货、余料、旧库存。请如实填写规格、锈蚀、仓库和用途；低价需要说明原因。</p>
		</div>
		<a class="btn btn-ghost btn-md" href={prefix + '/seller'}>卖家中心</a>
	</div>

	{#if form?.error}<div class="flash error">{form.error}</div>{/if}

	<form method="POST" enctype="multipart/form-data" class="form-card">
		<div class="form-grid">
			<label class="form-field"><span>品类</span><select name="category" required><option value="">请选择品类</option>{#each data.rules as rule}<option value={rule.category} selected={values.category === rule.category}>{rule.category}（市场参考 {rule.market_low}—{rule.market_high}）</option>{/each}</select></label>
			<label class="form-field"><span>规格</span><input name="spec" value={values.spec || ''} placeholder="例如：HRB400 Φ20" required /></label>
			<label class="form-field"><span>直径</span><input name="diameter" value={values.diameter || ''} placeholder="例如：Φ20" /></label>
			<label class="form-field"><span>长度</span><input name="length" value={values.length || ''} placeholder="例如：9m / 12m" /></label>
			<label class="form-field"><span>材质 / 牌号</span><input name="materialGrade" value={values.materialGrade || ''} placeholder="例如：HRB400E" /></label>
			<label class="form-field"><span>数量（吨）</span><input name="quantity" type="number" min="0.01" step="0.01" value={values.quantity || ''} required /></label>
			<label class="form-field"><span>急售单价（元/吨）</span><input name="price" type="number" min="0.01" step="0.01" value={values.price || ''} required /></label>
			<label class="form-field"><span>城市</span><input name="city" value={values.city || ''} placeholder="例如：杭州" required /></label>
			<label class="form-field span-2"><span>仓库 / 位置</span><input name="location" value={values.location || ''} placeholder="例如：临平区崇贤街道 3 号库" required /></label>
			<label class="form-field"><span>库龄</span><select name="storageDuration"><option value="">待确认</option>{#each storageOptions as option}<option value={option} selected={values.storageDuration === option}>{option}</option>{/each}</select></label>
			<label class="form-field"><span>锈蚀</span><select name="rustLevel"><option value="">待确认</option>{#each rustOptions as option}<option value={option} selected={values.rustLevel === option}>{option}</option>{/each}</select></label>
			<label class="form-field span-2"><span>适用场景（可多选）</span><div class="tag-row">{#each scenes as scene}<label class="tag gray"><input type="checkbox" name="scene" value={scene} checked={values.scene === scene} /> {scene}</label>{/each}</div></label>
			<label class="form-field span-2"><span>货物说明</span><textarea name="description" rows="3" placeholder="来源、用途、批次、外观、验收提示等" required>{values.description || ''}</textarea></label>
			<label class="form-field span-2"><span>锈蚀 / 外观描述</span><textarea name="rustDescription" rows="2">{values.rustDescription || ''}</textarea></label>
			<label class="form-field"><span>形状描述</span><input name="shapeDescription" value={values.shapeDescription || ''} placeholder="例如：成捆、部分散捆" /></label>
			<label class="form-field"><span>低价原因（低价时填写）</span><input name="priceReason" value={values.priceReason || ''} placeholder="例如：库存积压、项目取消" /></label>
			<label class="form-field"><span>联系电话</span><input name="contactPhone" value={values.contactPhone || data.user.phone || ''} /></label>
			<label class="form-field"><span>微信</span><input name="contactWechat" value={values.contactWechat || ''} /></label>
			<label class="form-field span-2"><span>实物图片（JPG / PNG / WEBP，单个不超过 10MB）</span><input name="images" type="file" accept=".jpg,.jpeg,.png,.webp" multiple /></label>
			<div class="form-field span-2">
				<span>其他条件</span>
				<div class="tag-row">
					<label class="tag gray"><input type="checkbox" name="hasWarranty" value="1" /> 有质保</label>
					<label class="tag gray"><input type="checkbox" name="canInspect" value="1" checked /> 可看货</label>
					<label class="tag gray"><input type="checkbox" name="canSmallTrial" value="1" /> 可小批量试提</label>
					<label class="tag gray"><input type="checkbox" name="hasIdMark" value="1" /> 有标识</label>
				</div>
			</div>
		</div>
		<div class="notice">发布后房源进入在售或运营复核队列。低于市场参考区间下限的货源会被标记为低价，低于可解释比例的价格需要人工复核。</div>
		<div class="form-actions">
			<a class="btn btn-ghost btn-md" href={prefix + '/listings'}>取消</a>
			<button class="btn btn-primary btn-md" type="submit">提交急售</button>
		</div>
	</form>
</div>
