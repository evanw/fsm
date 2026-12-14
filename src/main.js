function Link(a, b) {
	this.nodeA = a;
	this.nodeB = b;
	this.text = '';
	this.lineAngleAdjust = 0; // value to add to textAngle when link is straight line

	// make anchor point relative to the locations of nodeA and nodeB
	this.parallelPart = 0.5; // percentage from nodeA to nodeB
	this.perpendicularPart = 0; // pixels from line between nodeA and nodeB
}

Link.prototype.getAnchorPoint = function() {
	var dx = this.nodeB.x - this.nodeA.x;
	var dy = this.nodeB.y - this.nodeA.y;
	var scale = Math.sqrt(dx * dx + dy * dy);
	if(scale === 0) {
		return { 'x': this.nodeA.x, 'y': this.nodeA.y };
	}
	return {
		'x': this.nodeA.x + dx * this.parallelPart - dy * this.perpendicularPart / scale,
		'y': this.nodeA.y + dy * this.parallelPart + dx * this.perpendicularPart / scale
	};
};

Link.prototype.setAnchorPoint = function(x, y) {
	var dx = this.nodeB.x - this.nodeA.x;
	var dy = this.nodeB.y - this.nodeA.y;
	var scale = Math.sqrt(dx * dx + dy * dy);
	if(scale === 0) return;
	this.parallelPart = (dx * (x - this.nodeA.x) + dy * (y - this.nodeA.y)) / (scale * scale);
	this.perpendicularPart = (dx * (y - this.nodeA.y) - dy * (x - this.nodeA.x)) / scale;
	// snap to a straight line
	if(this.parallelPart > 0 && this.parallelPart < 1 && Math.abs(this.perpendicularPart) < snapToPadding) {
		this.lineAngleAdjust = (this.perpendicularPart < 0 ? Math.PI : 0);
		this.perpendicularPart = 0;
	}
};

Link.prototype.getEndPointsAndCircle = function() {
	if(this.perpendicularPart == 0) {
		var midX = (this.nodeA.x + this.nodeB.x) / 2;
		var midY = (this.nodeA.y + this.nodeB.y) / 2;
		var start = this.nodeA.closestPointOnCircle(midX, midY);
		var end = this.nodeB.closestPointOnCircle(midX, midY);
		return {
			'hasCircle': false,
			'startX': start.x,
			'startY': start.y,
			'endX': end.x,
			'endY': end.y,
		};
	}
	var anchor = this.getAnchorPoint();
	var circle = circleFromThreePoints(this.nodeA.x, this.nodeA.y, this.nodeB.x, this.nodeB.y, anchor.x, anchor.y);
	if(!isFinite(circle.x) || !isFinite(circle.y) || !isFinite(circle.radius) || circle.radius === 0) {
		var fallbackMidX = (this.nodeA.x + this.nodeB.x) / 2;
		var fallbackMidY = (this.nodeA.y + this.nodeB.y) / 2;
		var fallbackStart = this.nodeA.closestPointOnCircle(fallbackMidX, fallbackMidY);
		var fallbackEnd = this.nodeB.closestPointOnCircle(fallbackMidX, fallbackMidY);
		return {
			'hasCircle': false,
			'startX': fallbackStart.x,
			'startY': fallbackStart.y,
			'endX': fallbackEnd.x,
			'endY': fallbackEnd.y,
		};
	}
	var isReversed = (this.perpendicularPart > 0);
	var reverseScale = isReversed ? 1 : -1;
	var startAngle = Math.atan2(this.nodeA.y - circle.y, this.nodeA.x - circle.x) - reverseScale * nodeRadius / circle.radius;
	var endAngle = Math.atan2(this.nodeB.y - circle.y, this.nodeB.x - circle.x) + reverseScale * nodeRadius / circle.radius;
	var startX = circle.x + circle.radius * Math.cos(startAngle);
	var startY = circle.y + circle.radius * Math.sin(startAngle);
	var endX = circle.x + circle.radius * Math.cos(endAngle);
	var endY = circle.y + circle.radius * Math.sin(endAngle);
	return {
		'hasCircle': true,
		'startX': startX,
		'startY': startY,
		'endX': endX,
		'endY': endY,
		'startAngle': startAngle,
		'endAngle': endAngle,
		'circleX': circle.x,
		'circleY': circle.y,
		'circleRadius': circle.radius,
		'reverseScale': reverseScale,
		'isReversed': isReversed,
	};
};

Link.prototype.draw = function(c) {
	var stuff = this.getEndPointsAndCircle();
	// draw arc
	c.beginPath();
	if(stuff.hasCircle) {
		c.arc(stuff.circleX, stuff.circleY, stuff.circleRadius, stuff.startAngle, stuff.endAngle, stuff.isReversed);
	} else {
		c.moveTo(stuff.startX, stuff.startY);
		c.lineTo(stuff.endX, stuff.endY);
	}
	c.stroke();
	// draw the head of the arrow
	if(stuff.hasCircle) {
		drawArrow(c, stuff.endX, stuff.endY, stuff.endAngle - stuff.reverseScale * (Math.PI / 2));
	} else {
		drawArrow(c, stuff.endX, stuff.endY, Math.atan2(stuff.endY - stuff.startY, stuff.endX - stuff.startX));
	}
	// draw the text
	if(stuff.hasCircle) {
		var startAngle = stuff.startAngle;
		var endAngle = stuff.endAngle;
		if(endAngle < startAngle) {
			endAngle += Math.PI * 2;
		}
		var textAngle = (startAngle + endAngle) / 2 + (stuff.isReversed ? Math.PI : 0);
		var textX = stuff.circleX + stuff.circleRadius * Math.cos(textAngle);
		var textY = stuff.circleY + stuff.circleRadius * Math.sin(textAngle);
		drawText(c, this.text, textX, textY, textAngle, selectedObject == this);
	} else {
		var textX = (stuff.startX + stuff.endX) / 2;
		var textY = (stuff.startY + stuff.endY) / 2;
		var textAngle = Math.atan2(stuff.endX - stuff.startX, stuff.startY - stuff.endY);
		drawText(c, this.text, textX, textY, textAngle + this.lineAngleAdjust, selectedObject == this);
	}
};

Link.prototype.containsPoint = function(x, y) {
	var stuff = this.getEndPointsAndCircle();
	if(stuff.hasCircle) {
		var dx = x - stuff.circleX;
		var dy = y - stuff.circleY;
		var distance = Math.sqrt(dx * dx + dy * dy) - stuff.circleRadius;
		if(Math.abs(distance) < hitTargetPadding) {
			var angle = Math.atan2(dy, dx);
			var startAngle = stuff.startAngle;
			var endAngle = stuff.endAngle;
			if(stuff.isReversed) {
				var temp = startAngle;
				startAngle = endAngle;
				endAngle = temp;
			}
			if(endAngle < startAngle) {
				endAngle += Math.PI * 2;
			}
			if(angle < startAngle) {
				angle += Math.PI * 2;
			} else if(angle > endAngle) {
				angle -= Math.PI * 2;
			}
			return (angle > startAngle && angle < endAngle);
		}
	} else {
		var dx = stuff.endX - stuff.startX;
		var dy = stuff.endY - stuff.startY;
		var length = Math.sqrt(dx * dx + dy * dy);
		if(length === 0) return false;
		var percent = (dx * (x - stuff.startX) + dy * (y - stuff.startY)) / (length * length);
		var distance = (dx * (y - stuff.startY) - dy * (x - stuff.startX)) / length;
		return (percent > 0 && percent < 1 && Math.abs(distance) < hitTargetPadding);
	}
	return false;
};

function Node(x, y) {
	this.x = x;
	this.y = y;
	this.mouseOffsetX = 0;
	this.mouseOffsetY = 0;
	this.isAcceptState = false;
	this.text = '';
}

Node.prototype.setMouseStart = function(x, y) {
	this.mouseOffsetX = this.x - x;
	this.mouseOffsetY = this.y - y;
};

Node.prototype.setAnchorPoint = function(x, y) {
	this.x = x + this.mouseOffsetX;
	this.y = y + this.mouseOffsetY;
};

Node.prototype.draw = function(c) {
	// draw the circle
	c.beginPath();
	c.arc(this.x, this.y, nodeRadius, 0, 2 * Math.PI, false);
	c.stroke();

	// draw the text
	drawText(c, this.text, this.x, this.y, null, selectedObject == this);

	// draw a double circle for an accept state
	if(this.isAcceptState) {
		c.beginPath();
		c.arc(this.x, this.y, nodeRadius - 6, 0, 2 * Math.PI, false);
		c.stroke();
	}
};

Node.prototype.closestPointOnCircle = function(x, y) {
	var dx = x - this.x;
	var dy = y - this.y;
	var scale = Math.sqrt(dx * dx + dy * dy);
	if(scale === 0) {
		return {
			'x': this.x + nodeRadius,
			'y': this.y,
		};
	}
	return {
		'x': this.x + dx * nodeRadius / scale,
		'y': this.y + dy * nodeRadius / scale,
	};
};

Node.prototype.containsPoint = function(x, y) {
	return (x - this.x) * (x - this.x) + (y - this.y) * (y - this.y) < nodeRadius * nodeRadius;
};

function SelfLink(node, mouse) {
	this.node = node;
	this.anchorAngle = 0;
	this.mouseOffsetAngle = 0;
	this.text = '';

	if(mouse) {
		this.setAnchorPoint(mouse.x, mouse.y);
	}
}

SelfLink.prototype.setMouseStart = function(x, y) {
	this.mouseOffsetAngle = this.anchorAngle - Math.atan2(y - this.node.y, x - this.node.x);
};

SelfLink.prototype.setAnchorPoint = function(x, y) {
	this.anchorAngle = Math.atan2(y - this.node.y, x - this.node.x) + this.mouseOffsetAngle;
	// snap to 90 degrees
	var snap = Math.round(this.anchorAngle / (Math.PI / 2)) * (Math.PI / 2);
	if(Math.abs(this.anchorAngle - snap) < 0.1) this.anchorAngle = snap;
	// keep in the range -pi to pi so our containsPoint() function always works
	if(this.anchorAngle < -Math.PI) this.anchorAngle += 2 * Math.PI;
	if(this.anchorAngle > Math.PI) this.anchorAngle -= 2 * Math.PI;
};

SelfLink.prototype.getEndPointsAndCircle = function() {
	var circleX = this.node.x + 1.5 * nodeRadius * Math.cos(this.anchorAngle);
	var circleY = this.node.y + 1.5 * nodeRadius * Math.sin(this.anchorAngle);
	var circleRadius = 0.75 * nodeRadius;
	var startAngle = this.anchorAngle - Math.PI * 0.8;
	var endAngle = this.anchorAngle + Math.PI * 0.8;
	var startX = circleX + circleRadius * Math.cos(startAngle);
	var startY = circleY + circleRadius * Math.sin(startAngle);
	var endX = circleX + circleRadius * Math.cos(endAngle);
	var endY = circleY + circleRadius * Math.sin(endAngle);
	return {
		'hasCircle': true,
		'startX': startX,
		'startY': startY,
		'endX': endX,
		'endY': endY,
		'startAngle': startAngle,
		'endAngle': endAngle,
		'circleX': circleX,
		'circleY': circleY,
		'circleRadius': circleRadius
	};
};

SelfLink.prototype.draw = function(c) {
	var stuff = this.getEndPointsAndCircle();
	// draw arc
	c.beginPath();
	c.arc(stuff.circleX, stuff.circleY, stuff.circleRadius, stuff.startAngle, stuff.endAngle, false);
	c.stroke();
	// draw the text on the loop farthest from the node
	var textX = stuff.circleX + stuff.circleRadius * Math.cos(this.anchorAngle);
	var textY = stuff.circleY + stuff.circleRadius * Math.sin(this.anchorAngle);
	drawText(c, this.text, textX, textY, this.anchorAngle, selectedObject == this);
	// draw the head of the arrow
	drawArrow(c, stuff.endX, stuff.endY, stuff.endAngle + Math.PI * 0.4);
};

SelfLink.prototype.containsPoint = function(x, y) {
	var stuff = this.getEndPointsAndCircle();
	var dx = x - stuff.circleX;
	var dy = y - stuff.circleY;
	var distance = Math.sqrt(dx * dx + dy * dy) - stuff.circleRadius;
	return (Math.abs(distance) < hitTargetPadding);
};

function StartLink(node, start) {
	this.node = node;
	this.deltaX = 0;
	this.deltaY = 0;
	this.text = '';

	if(start) {
		this.setAnchorPoint(start.x, start.y);
	}
}

StartLink.prototype.setAnchorPoint = function(x, y) {
	this.deltaX = x - this.node.x;
	this.deltaY = y - this.node.y;

	if(Math.abs(this.deltaX) < snapToPadding) {
		this.deltaX = 0;
	}

	if(Math.abs(this.deltaY) < snapToPadding) {
		this.deltaY = 0;
	}
};

StartLink.prototype.getEndPoints = function() {
	var startX = this.node.x + this.deltaX;
	var startY = this.node.y + this.deltaY;
	var end = this.node.closestPointOnCircle(startX, startY);
	return {
		'startX': startX,
		'startY': startY,
		'endX': end.x,
		'endY': end.y,
	};
};

StartLink.prototype.draw = function(c) {
	var stuff = this.getEndPoints();

	// draw the line
	c.beginPath();
	c.moveTo(stuff.startX, stuff.startY);
	c.lineTo(stuff.endX, stuff.endY);
	c.stroke();

	// draw the text at the end without the arrow
	var textAngle = Math.atan2(stuff.startY - stuff.endY, stuff.startX - stuff.endX);
	drawText(c, this.text, stuff.startX, stuff.startY, textAngle, selectedObject == this);

	// draw the head of the arrow
	drawArrow(c, stuff.endX, stuff.endY, Math.atan2(-this.deltaY, -this.deltaX));
};

StartLink.prototype.containsPoint = function(x, y) {
	var stuff = this.getEndPoints();
	var dx = stuff.endX - stuff.startX;
	var dy = stuff.endY - stuff.startY;
	var length = Math.sqrt(dx * dx + dy * dy);
	if(length === 0) return false;
	var percent = (dx * (x - stuff.startX) + dy * (y - stuff.startY)) / (length * length);
	var distance = (dx * (y - stuff.startY) - dy * (x - stuff.startX)) / length;
	return (percent > 0 && percent < 1 && Math.abs(distance) < hitTargetPadding);
};

function TemporaryLink(from, to) {
	this.from = from;
	this.to = to;
}

TemporaryLink.prototype.draw = function(c) {
	// draw the line
	c.beginPath();
	c.moveTo(this.to.x, this.to.y);
	c.lineTo(this.from.x, this.from.y);
	c.stroke();

	// draw the head of the arrow
	drawArrow(c, this.to.x, this.to.y, Math.atan2(this.to.y - this.from.y, this.to.x - this.from.x));
};

// draw using this instead of a canvas and call toLaTeX() afterward
function ExportAsLaTeX() {
	this._points = [];
	this._texData = '';
	this._scale = 0.1; // to convert pixels to document space (TikZ breaks if the numbers get too big, above 500?)

	this.toLaTeX = function() {
		return '\\documentclass[12pt]{article}\n' +
			'\\usepackage{tikz}\n' +
			'\n' +
			'\\begin{document}\n' +
			'\n' +
			'\\begin{center}\n' +
			'\\begin{tikzpicture}[scale=0.2]\n' +
			'\\tikzstyle{every node}+=[inner sep=0pt]\n' +
			this._texData +
			'\\end{tikzpicture}\n' +
			'\\end{center}\n' +
			'\n' +
			'\\end{document}\n';
	};

	this.beginPath = function() {
		this._points = [];
	};
	this.arc = function(x, y, radius, startAngle, endAngle, isReversed) {
		x *= this._scale;
		y *= this._scale;
		radius *= this._scale;
		if(endAngle - startAngle == Math.PI * 2) {
			this._texData += '\\draw [' + this.strokeStyle + '] (' + fixed(x, 3) + ',' + fixed(-y, 3) + ') circle (' + fixed(radius, 3) + ');\n';
		} else {
			if(isReversed) {
				var temp = startAngle;
				startAngle = endAngle;
				endAngle = temp;
			}
			if(endAngle < startAngle) {
				endAngle += Math.PI * 2;
			}
			// TikZ needs the angles to be in between -2pi and 2pi or it breaks
			if(Math.min(startAngle, endAngle) < -2 * Math.PI) {
				startAngle += 2 * Math.PI;
				endAngle += 2 * Math.PI;
			} else if(Math.max(startAngle, endAngle) > 2 * Math.PI) {
				startAngle -= 2 * Math.PI;
				endAngle -= 2 * Math.PI;
			}
			startAngle = -startAngle;
			endAngle = -endAngle;
			this._texData += '\\draw [' + this.strokeStyle + '] (' + fixed(x + radius * Math.cos(startAngle), 3) + ',' + fixed(-y + radius * Math.sin(startAngle), 3) + ') arc (' + fixed(startAngle * 180 / Math.PI, 5) + ':' + fixed(endAngle * 180 / Math.PI, 5) + ':' + fixed(radius, 3) + ');\n';
		}
	};
	this.moveTo = this.lineTo = function(x, y) {
		x *= this._scale;
		y *= this._scale;
		this._points.push({ 'x': x, 'y': y });
	};
	this.stroke = function() {
		if(this._points.length == 0) return;
		this._texData += '\\draw [' + this.strokeStyle + ']';
		for(var i = 0; i < this._points.length; i++) {
			var p = this._points[i];
			this._texData += (i > 0 ? ' --' : '') + ' (' + fixed(p.x, 2) + ',' + fixed(-p.y, 2) + ')';
		}
		this._texData += ';\n';
	};
	this.fill = function() {
		if(this._points.length == 0) return;
		this._texData += '\\fill [' + this.strokeStyle + ']';
		for(var i = 0; i < this._points.length; i++) {
			var p = this._points[i];
			this._texData += (i > 0 ? ' --' : '') + ' (' + fixed(p.x, 2) + ',' + fixed(-p.y, 2) + ')';
		}
		this._texData += ';\n';
	};
	this.measureText = function(text) {
		var c = canvas.getContext('2d');
		c.font = '20px "Times New Roman", serif';
		return c.measureText(text);
	};
	this.advancedFillText = function(text, originalText, x, y, angleOrNull) {
		if(text.trim().length > 0) {
			var nodeParams = '';
			// x and y start off as the center of the text, but will be moved to one side of the box when angleOrNull != null
			if(angleOrNull != null) {
				var width = this.measureText(text).width;
				var dx = Math.cos(angleOrNull);
				var dy = Math.sin(angleOrNull);
				if(Math.abs(dx) > Math.abs(dy)) {
					if(dx > 0) nodeParams = '[right] ', x -= width / 2;
					else nodeParams = '[left] ', x += width / 2;
				} else {
					if(dy > 0) nodeParams = '[below] ', y -= 10;
					else nodeParams = '[above] ', y += 10;
				}
			}
			x *= this._scale;
			y *= this._scale;
			this._texData += '\\draw (' + fixed(x, 2) + ',' + fixed(-y, 2) + ') node ' + nodeParams + '{$' + originalText.replace(/ /g, '\\mbox{ }') + '$};\n';
		}
	};

	this.translate = this.save = this.restore = this.clearRect = function(){};
}

// draw using this instead of a canvas and call toSVG() afterward
function ExportAsSVG() {
	this.fillStyle = 'black';
	this.strokeStyle = 'black';
	this.lineWidth = 1;
	this.font = '12px Arial, sans-serif';
	this._points = [];
	this._svgData = '';
	this._transX = 0;
	this._transY = 0;

	this.toSVG = function() {
		return '<?xml version="1.0" standalone="no"?>\n<!DOCTYPE svg PUBLIC "-//W3C//DTD SVG 1.1//EN" "http://www.w3.org/Graphics/SVG/1.1/DTD/svg11.dtd">\n\n<svg width="800" height="600" version="1.1" xmlns="http://www.w3.org/2000/svg">\n' + this._svgData + '</svg>\n';
	};

	this.beginPath = function() {
		this._points = [];
	};
	this.arc = function(x, y, radius, startAngle, endAngle, isReversed) {
		x += this._transX;
		y += this._transY;
		var style = 'stroke="' + this.strokeStyle + '" stroke-width="' + this.lineWidth + '" fill="none"';

		if(endAngle - startAngle == Math.PI * 2) {
			this._svgData += '\t<ellipse ' + style + ' cx="' + fixed(x, 3) + '" cy="' + fixed(y, 3) + '" rx="' + fixed(radius, 3) + '" ry="' + fixed(radius, 3) + '"/>\n';
		} else {
			if(isReversed) {
				var temp = startAngle;
				startAngle = endAngle;
				endAngle = temp;
			}

			if(endAngle < startAngle) {
				endAngle += Math.PI * 2;
			}

			var startX = x + radius * Math.cos(startAngle);
			var startY = y + radius * Math.sin(startAngle);
			var endX = x + radius * Math.cos(endAngle);
			var endY = y + radius * Math.sin(endAngle);
			var useGreaterThan180 = (Math.abs(endAngle - startAngle) > Math.PI);
			var goInPositiveDirection = 1;

			this._svgData += '\t<path ' + style + ' d="';
			this._svgData += 'M ' + fixed(startX, 3) + ',' + fixed(startY, 3) + ' '; // startPoint(startX, startY)
			this._svgData += 'A ' + fixed(radius, 3) + ',' + fixed(radius, 3) + ' '; // radii(radius, radius)
			this._svgData += '0 '; // value of 0 means perfect circle, others mean ellipse
			this._svgData += +useGreaterThan180 + ' ';
			this._svgData += +goInPositiveDirection + ' ';
			this._svgData += fixed(endX, 3) + ',' + fixed(endY, 3); // endPoint(endX, endY)
			this._svgData += '"/>\n';
		}
	};
	this.moveTo = this.lineTo = function(x, y) {
		x += this._transX;
		y += this._transY;
		this._points.push({ 'x': x, 'y': y });
	};
	this.stroke = function() {
		if(this._points.length == 0) return;
		this._svgData += '\t<polyline fill="none" stroke="' + this.strokeStyle + '" stroke-width="' + this.lineWidth + '" points="';
		for(var i = 0; i < this._points.length; i++) {
			this._svgData += (i > 0 ? ' ' : '') + fixed(this._points[i].x, 3) + ',' + fixed(this._points[i].y, 3);
		}
		this._svgData += '"/>\n';
	};
	this.fill = function() {
		if(this._points.length == 0) return;
		this._svgData += '\t<polygon fill="' + this.fillStyle + '" stroke-width="' + this.lineWidth + '" points="';
		for(var i = 0; i < this._points.length; i++) {
			this._svgData += (i > 0 ? ' ' : '') + fixed(this._points[i].x, 3) + ',' + fixed(this._points[i].y, 3);
		}
		this._svgData += '"/>\n';
	};
	this.measureText = function(text) {
		var c = canvas.getContext('2d');
		c.font = '20px "Times New Roman", serif';
		return c.measureText(text);
	};
	this.fillText = function(text, x, y) {
		x += this._transX;
		y += this._transY;
		if(text.trim().length > 0) {
			this._svgData += '\t<text x="' + fixed(x, 3) + '" y="' + fixed(y, 3) + '" font-family="Times New Roman" font-size="20">' + textToXML(text) + '</text>\n';
		}
	};
	this.translate = function(x, y) {
		this._transX = x;
		this._transY = y;
	};

	this.save = this.restore = this.clearRect = function(){};
}

var greekLetterNames = [ 'Alpha', 'Beta', 'Gamma', 'Delta', 'Epsilon', 'Zeta', 'Eta', 'Theta', 'Iota', 'Kappa', 'Lambda', 'Mu', 'Nu', 'Xi', 'Omicron', 'Pi', 'Rho', 'Sigma', 'Tau', 'Upsilon', 'Phi', 'Chi', 'Psi', 'Omega' ];

function convertLatexShortcuts(text) {
	text = text || '';
	// html greek characters
	for(var i = 0; i < greekLetterNames.length; i++) {
		var name = greekLetterNames[i];
		text = text.replace(new RegExp('\\\\' + name, 'g'), String.fromCharCode(913 + i + (i > 16)));
		text = text.replace(new RegExp('\\\\' + name.toLowerCase(), 'g'), String.fromCharCode(945 + i + (i > 16)));
	}

	// subscripts
	for(var i = 0; i < 10; i++) {
		text = text.replace(new RegExp('_' + i, 'g'), String.fromCharCode(8320 + i));
	}

	return text;
}

function textToXML(text) {
	text = text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
	var result = '';
	for(var i = 0; i < text.length; i++) {
		var c = text.charCodeAt(i);
		if(c >= 0x20 && c <= 0x7E) {
			result += text[i];
		} else {
			result += '&#' + c + ';';
		}
	}
	return result;
}

function drawArrow(c, x, y, angle) {
	var dx = Math.cos(angle);
	var dy = Math.sin(angle);
	c.beginPath();
	c.moveTo(x, y);
	c.lineTo(x - 8 * dx + 5 * dy, y - 8 * dy - 5 * dx);
	c.lineTo(x - 8 * dx - 5 * dy, y - 8 * dy + 5 * dx);
	c.fill();
}

function canvasHasFocus() {
	var activeElement = document.activeElement || document.body;
	return activeElement == document.body || activeElement == canvas || activeElement == mobileTextInput;
}

function isTouchDevice() {
	return ('ontouchstart' in window || navigator.maxTouchPoints > 0);
}

function ensureMobileTextInput() {
	if(mobileTextInput) return;

	mobileTextInput = document.createElement('input');
	mobileTextInput.type = 'text';
	mobileTextInput.autocapitalize = 'none';
	mobileTextInput.autocomplete = 'off';
	mobileTextInput.autocorrect = 'off';
	mobileTextInput.spellcheck = false;
	mobileTextInput.setAttribute('aria-label', 'Selected FSM label');
	mobileTextInput.style.position = 'fixed';
	mobileTextInput.style.left = '0';
	mobileTextInput.style.bottom = '0';
	mobileTextInput.style.width = '1px';
	mobileTextInput.style.height = '1px';
	mobileTextInput.style.opacity = '0.01';
	mobileTextInput.style.border = '0';
	mobileTextInput.style.padding = '0';
	mobileTextInput.style.fontSize = '16px';
	mobileTextInput.style.background = 'transparent';
	mobileTextInput.style.color = 'transparent';
	mobileTextInput.style.caretColor = 'transparent';
	mobileTextInput.style.zIndex = '-1';

	mobileTextInput.addEventListener('input', function() {
		if(selectedObject != null && 'text' in selectedObject) {
			stopSimulation();
			selectedObject.text = mobileTextInput.value;
			commitState();
			resetCaret();
			draw();
		}
	});

	mobileTextInput.addEventListener('keydown', function(e) {
		if(e.key === 'Enter' || e.key === 'Escape') {
			e.preventDefault();
			mobileTextInput.blur();
		}
	});

	document.body.appendChild(mobileTextInput);
}

function syncMobileTextInput(shouldFocus) {
	if(!isTouchDevice()) return;
	ensureMobileTextInput();

	if(selectedObject != null && 'text' in selectedObject) {
		mobileTextInput.value = selectedObject.text || '';
		mobileTextInput.disabled = false;
		if(shouldFocus) {
			mobileTextInput.focus({ preventScroll: true });
			mobileTextInput.setSelectionRange(mobileTextInput.value.length, mobileTextInput.value.length);
		}
	} else {
		mobileTextInput.value = '';
		mobileTextInput.disabled = true;
		mobileTextInput.blur();
	}
}

function drawText(c, originalText, x, y, angleOrNull, isSelected) {
	originalText = originalText || '';
	var text = convertLatexShortcuts(originalText);
	c.font = '20px "Times New Roman", serif';
	var width = c.measureText(text).width;

	// center the text
	x -= width / 2;

	// position the text intelligently if given an angle
	if(angleOrNull != null) {
		var cos = Math.cos(angleOrNull);
		var sin = Math.sin(angleOrNull);
		var cornerPointX = (width / 2 + 5) * (cos > 0 ? 1 : -1);
		var cornerPointY = (10 + 5) * (sin > 0 ? 1 : -1);
		var slide = sin * Math.pow(Math.abs(sin), 40) * cornerPointX - cos * Math.pow(Math.abs(cos), 10) * cornerPointY;
		x += cornerPointX - sin * slide;
		y += cornerPointY + cos * slide;
	}

	// draw text and caret (round the coordinates so the caret falls on a pixel)
	if('advancedFillText' in c) {
		c.advancedFillText(text, originalText, x + width / 2, y, angleOrNull);
	} else {
		x = Math.round(x);
		y = Math.round(y);
		c.fillText(text, x, y + 6);
		if(isSelected && caretVisible && canvasHasFocus() && document.hasFocus()) {
			x += width;
			c.beginPath();
			c.moveTo(x, y - 10);
			c.lineTo(x, y + 10);
			c.stroke();
		}
	}
}

var caretTimer;
var caretVisible = true;

function resetCaret() {
	clearInterval(caretTimer);
	caretTimer = setInterval(function() {
		caretVisible = !caretVisible;
		draw();
	}, 500);
	caretVisible = true;
}

var canvas;
var nodeRadius = 30;
var nodes = [];
var links = [];

var snapToPadding = 6; // pixels
var hitTargetPadding = 6; // pixels
var selectedObject = null; // either a Link or a Node
var currentLink = null; // a Link
var movingObject = false;
var originalClick;
var mobileTextInput = null;
var simulatedObjects = new Set();
var simulationTimers = [];

function drawUsing(c) {
	c.clearRect(0, 0, canvas.width, canvas.height);
	c.save();
	c.translate(0.5, 0.5);

	for(var i = 0; i < nodes.length; i++) {
		var isSimNode = simulatedObjects.has(nodes[i]);
		c.lineWidth = isSimNode ? 2.5 : 1;
		c.fillStyle = c.strokeStyle = isSimNode ? '#8b5cf6' : (nodes[i] == selectedObject ? 'blue' : 'black');
		nodes[i].draw(c);
	}
	for(var i = 0; i < links.length; i++) {
		var isSimLink = simulatedObjects.has(links[i]);
		c.lineWidth = isSimLink ? 2.5 : 1;
		c.fillStyle = c.strokeStyle = isSimLink ? '#8b5cf6' : (links[i] == selectedObject ? 'blue' : 'black');
		links[i].draw(c);
	}
	if(currentLink != null) {
		c.lineWidth = 1;
		c.fillStyle = c.strokeStyle = 'black';
		currentLink.draw(c);
	}

	c.restore();
}

var needsRedraw = true;
var renderLoopStarted = false;
function draw() {
	needsRedraw = true;
}

function renderLoop() {
	if(!canvas) {
		requestAnimationFrame(renderLoop);
		return;
	}
	if(needsRedraw) {
		drawUsing(canvas.getContext('2d'));
		needsRedraw = false;
	}
	requestAnimationFrame(renderLoop);
}

function startRenderLoop() {
	if(renderLoopStarted) return;
	renderLoopStarted = true;
	requestAnimationFrame(renderLoop);
}

function selectObject(x, y) {
	for(var i = 0; i < nodes.length; i++) {
		if(nodes[i].containsPoint(x, y)) {
			return nodes[i];
		}
	}
	for(var i = 0; i < links.length; i++) {
		if(links[i].containsPoint(x, y)) {
			return links[i];
		}
	}
	return null;
}

function snapNode(node) {
	for(var i = 0; i < nodes.length; i++) {
		if(nodes[i] == node) continue;

		if(Math.abs(node.x - nodes[i].x) < snapToPadding) {
			node.x = nodes[i].x;
		}

		if(Math.abs(node.y - nodes[i].y) < snapToPadding) {
			node.y = nodes[i].y;
		}
	}
}

var shift = false;
window._touchArrowMode = false;

// Expose shift so external scripts / debuggers can inspect or toggle it
Object.defineProperty(window, '_fsmShift', {
	get: function() { return shift; },
	set: function(v) { shift = !!v; }
});

function setArrowMode(active) {
	window._touchArrowMode = !!active;
	shift = !!active;
	var btn = document.getElementById('btnArrowMode');
	if(btn) {
		btn.textContent = active ? 'Arrow ON' : 'Arrow Mode';
		btn.classList.toggle('btn-active', !!active);
	}
}

function stopSimulation() {
	if(simulationTimers.length === 0 && simulatedObjects.size === 0) return;
	for(var i = 0; i < simulationTimers.length; i++) {
		clearTimeout(simulationTimers[i]);
	}
	simulationTimers = [];
	simulatedObjects.clear();
	draw();
}

function crossBrowserRelativeMousePos(e) {
	var rect = canvas.getBoundingClientRect();
	var scaleX = canvas.width / (rect.width || 1);
	var scaleY = canvas.height / (rect.height || 1);
	var clientX = (e.touches && e.touches[0]) ? e.touches[0].clientX : e.clientX;
	var clientY = (e.touches && e.touches[0]) ? e.touches[0].clientY : e.clientY;
	return {
		'x': (clientX - rect.left) * scaleX,
		'y': (clientY - rect.top) * scaleY
	};
}

function output(text) {
	var element = document.getElementById('output');
	if(!element) return;
	element.value = text;
	element.classList.toggle('active', Boolean(text && text.trim() !== ''));
	if(text && text.trim() !== '') {
		element.focus();
		element.select();
	}
}

function saveAsPNG() {
	if(!canvas) return;
	var oldSelectedObject = selectedObject;
	var oldSimulated = simulatedObjects;
	selectedObject = null;
	simulatedObjects = new Set();

	var exportCanvas = document.createElement('canvas');
	exportCanvas.width = canvas.width;
	exportCanvas.height = canvas.height;
	var exportCtx = exportCanvas.getContext('2d');

	var layerCanvas = document.createElement('canvas');
	layerCanvas.width = canvas.width;
	layerCanvas.height = canvas.height;
	drawUsing(layerCanvas.getContext('2d'));

	exportCtx.fillStyle = '#ffffff';
	exportCtx.fillRect(0, 0, exportCanvas.width, exportCanvas.height);
	exportCtx.drawImage(layerCanvas, 0, 0);

	selectedObject = oldSelectedObject;
	simulatedObjects = oldSimulated;
	draw();

	var pngData = exportCanvas.toDataURL('image/png');
	var a = document.createElement('a');
	a.href = pngData;
	a.download = 'fsm.png';
	a.click();
}

function saveAsSVG() {
	if(!canvas) return;
	var exporter = new ExportAsSVG();
	var oldSelectedObject = selectedObject;
	var oldSimulated = simulatedObjects;
	selectedObject = null;
	simulatedObjects = new Set();
	drawUsing(exporter);
	selectedObject = oldSelectedObject;
	simulatedObjects = oldSimulated;
	output(exporter.toSVG());
}

function saveAsLaTeX() {
	if(!canvas) return;
	var exporter = new ExportAsLaTeX();
	var oldSelectedObject = selectedObject;
	var oldSimulated = simulatedObjects;
	selectedObject = null;
	simulatedObjects = new Set();
	drawUsing(exporter);
	selectedObject = oldSelectedObject;
	simulatedObjects = oldSimulated;
	output(exporter.toLaTeX());
}

function det(a, b, c, d, e, f, g, h, i) {
	return a * e * i + b * f * g + c * d * h - a * f * h - b * d * i - c * e * g;
}

function circleFromThreePoints(x1, y1, x2, y2, x3, y3) {
	var a = det(x1, y1, 1, x2, y2, 1, x3, y3, 1);
	var bx = -det(x1 * x1 + y1 * y1, y1, 1, x2 * x2 + y2 * y2, y2, 1, x3 * x3 + y3 * y3, y3, 1);
	var by = det(x1 * x1 + y1 * y1, x1, 1, x2 * x2 + y2 * y2, x2, 1, x3 * x3 + y3 * y3, x3, 1);
	var c = -det(x1 * x1 + y1 * y1, x1, y1, x2 * x2 + y2 * y2, x2, y2, x3 * x3 + y3 * y3, x3, y3);
	return {
		'x': -bx / (2 * a),
		'y': -by / (2 * a),
		'radius': Math.sqrt(bx * bx + by * by - 4 * a * c) / (2 * Math.abs(a))
	};
}

function fixed(number, digits) {
	return number.toFixed(digits).replace(/0+$/, '').replace(/\.$/, '');
}

function readStorage(key) {
	try {
		return window.localStorage ? window.localStorage.getItem(key) : null;
	} catch(e) {
		return null;
	}
}

function writeStorage(key, value) {
	try {
		if(window.localStorage) {
			window.localStorage.setItem(key, value);
		}
	} catch(e) {
		// Ignore quota / private-mode storage errors
	}
}

function deserializeFSM(jsonStr) {
	if(typeof jsonStr !== 'string' || !jsonStr.trim()) {
		return null;
	}
	var backup = JSON.parse(jsonStr);
	if(!backup || !Array.isArray(backup.nodes) || !Array.isArray(backup.links)) {
		throw new Error('Invalid FSM format: expected "nodes" and "links" arrays.');
	}

	var parsedNodes = [];
	for(var i = 0; i < backup.nodes.length; i++) {
		var backupNode = backup.nodes[i];
		if(!backupNode || typeof backupNode.x !== 'number' || typeof backupNode.y !== 'number' || !isFinite(backupNode.x) || !isFinite(backupNode.y)) {
			continue;
		}
		var node = new Node(backupNode.x, backupNode.y);
		node.isAcceptState = Boolean(backupNode.isAcceptState);
		node.text = typeof backupNode.text === 'string' ? backupNode.text : '';
		parsedNodes.push(node);
	}

	var parsedLinks = [];
	for(var j = 0; j < backup.links.length; j++) {
		var backupLink = backup.links[j];
		if(!backupLink || typeof backupLink.type !== 'string') continue;

		var link = null;
		if(backupLink.type == 'SelfLink') {
			var selfNode = parsedNodes[backupLink.node];
			if(!selfNode) continue;
			link = new SelfLink(selfNode);
			link.anchorAngle = isFinite(backupLink.anchorAngle) ? backupLink.anchorAngle : 0;
			link.text = typeof backupLink.text === 'string' ? backupLink.text : '';
		} else if(backupLink.type == 'StartLink') {
			var startNode = parsedNodes[backupLink.node];
			if(!startNode) continue;
			link = new StartLink(startNode);
			link.deltaX = isFinite(backupLink.deltaX) ? backupLink.deltaX : -50;
			link.deltaY = isFinite(backupLink.deltaY) ? backupLink.deltaY : 0;
			link.text = typeof backupLink.text === 'string' ? backupLink.text : '';
		} else if(backupLink.type == 'Link') {
			var nodeA = parsedNodes[backupLink.nodeA];
			var nodeB = parsedNodes[backupLink.nodeB];
			if(!nodeA || !nodeB) continue;
			link = new Link(nodeA, nodeB);
			link.parallelPart = isFinite(backupLink.parallelPart) ? backupLink.parallelPart : 0.5;
			link.perpendicularPart = isFinite(backupLink.perpendicularPart) ? backupLink.perpendicularPart : 0;
			link.text = typeof backupLink.text === 'string' ? backupLink.text : '';
			link.lineAngleAdjust = isFinite(backupLink.lineAngleAdjust) ? backupLink.lineAngleAdjust : 0;
		}
		if(link != null) {
			parsedLinks.push(link);
		}
	}

	return { nodes: parsedNodes, links: parsedLinks };
}

function applyDeserializedFSM(parsed) {
	nodes = parsed.nodes;
	links = parsed.links;
}

function restoreBackup() {
	var raw = readStorage('fsm');
	if(!raw) {
		nodes = [];
		links = [];
		return;
	}

	try {
		var parsed = deserializeFSM(raw);
		if(parsed) {
			applyDeserializedFSM(parsed);
		}
	} catch(e) {
		writeStorage('fsm', '');
		nodes = [];
		links = [];
	}
}

function serializeFSM() {
	var backup = {
		'nodes': [],
		'links': [],
	};
	for(var i = 0; i < nodes.length; i++) {
		var node = nodes[i];
		backup.nodes.push({
			'x': node.x,
			'y': node.y,
			'text': node.text,
			'isAcceptState': node.isAcceptState,
		});
	}
	for(var i = 0; i < links.length; i++) {
		var link = links[i];
		var backupLink = null;
		if(link instanceof SelfLink) {
			backupLink = {
				'type': 'SelfLink',
				'node': nodes.indexOf(link.node),
				'text': link.text,
				'anchorAngle': link.anchorAngle,
			};
		} else if(link instanceof StartLink) {
			backupLink = {
				'type': 'StartLink',
				'node': nodes.indexOf(link.node),
				'text': link.text,
				'deltaX': link.deltaX,
				'deltaY': link.deltaY,
			};
		} else if(link instanceof Link) {
			backupLink = {
				'type': 'Link',
				'nodeA': nodes.indexOf(link.nodeA),
				'nodeB': nodes.indexOf(link.nodeB),
				'text': link.text,
				'lineAngleAdjust': link.lineAngleAdjust,
				'parallelPart': link.parallelPart,
				'perpendicularPart': link.perpendicularPart,
			};
		}
		if(backupLink != null) {
			backup.links.push(backupLink);
		}
	}

	return JSON.stringify(backup);
}

function saveBackup() {
	writeStorage('fsm', serializeFSM());
}

/*
 Finite State Machine Designer (http://madebyevan.com/fsm/)
 License: MIT License (see below)

 Copyright (c) 2010 Evan Wallace

 Permission is hereby granted, free of charge, to any person
 obtaining a copy of this software and associated documentation
 files (the "Software"), to deal in the Software without
 restriction, including without limitation the rights to use,
 copy, modify, merge, publish, distribute, sublicense, and/or sell
 copies of the Software, and to permit persons to whom the
 Software is furnished to do so, subject to the following
 conditions:

 The above copyright notice and this permission notice shall be
 included in all copies or substantial portions of the Software.

 THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND,
 EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES
 OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND
 NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT
 HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY,
 WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING
 FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR
 OTHER DEALINGS IN THE SOFTWARE.
*/

// ==========================================
// MODERN FEATURES & ENHANCEMENTS BY ANTIGRAVITY
// ==========================================

// --- Undo / Redo System ---
const MAX_HISTORY = 100;
let historyStack = [];
let historyIndex = -1;
let isRestoringHistory = false;

function updateHistoryButtons() {
	const btnUndo = document.getElementById('btnUndo');
	const btnRedo = document.getElementById('btnRedo');
	if(btnUndo) btnUndo.disabled = historyIndex <= 0;
	if(btnRedo) btnRedo.disabled = historyIndex < 0 || historyIndex >= historyStack.length - 1;
}

function pushHistory() {
	if(isRestoringHistory) return;
	const stateStr = serializeFSM();
	if(historyIndex >= 0 && historyStack[historyIndex] === stateStr) {
		updateHistoryButtons();
		return;
	}
	historyStack = historyStack.slice(0, historyIndex + 1);
	historyStack.push(stateStr);
	if(historyStack.length > MAX_HISTORY) {
		historyStack.shift();
	}
	historyIndex = historyStack.length - 1;
	writeStorage('fsm', stateStr);
	updateHistoryButtons();
}

function commitState() {
	saveBackup();
	pushHistory();
}

function restoreHistoryState(stateStr) {
	isRestoringHistory = true;
	try {
		const parsed = deserializeFSM(stateStr);
		if(parsed) {
			applyDeserializedFSM(parsed);
		}
		writeStorage('fsm', stateStr);
	} finally {
		isRestoringHistory = false;
	}
	stopSimulation();
	selectedObject = null;
	currentLink = null;
	movingObject = false;
	syncMobileTextInput(false);
	updateHistoryButtons();
	draw();
}

function undo() {
	if(historyIndex > 0) {
		historyIndex--;
		restoreHistoryState(historyStack[historyIndex]);
	}
}

function redo() {
	if(historyIndex < historyStack.length - 1) {
		historyIndex++;
		restoreHistoryState(historyStack[historyIndex]);
	}
}

function deleteSelectedObject() {
	if(selectedObject == null) return;
	stopSimulation();

	for(var i = 0; i < nodes.length; i++) {
		if(nodes[i] == selectedObject) {
			nodes.splice(i--, 1);
		}
	}
	for(var j = 0; j < links.length; j++) {
		if(links[j] == selectedObject || links[j].node == selectedObject || links[j].nodeA == selectedObject || links[j].nodeB == selectedObject) {
			links.splice(j--, 1);
		}
	}
	selectedObject = null;
	currentLink = null;
	movingObject = false;
	syncMobileTextInput(false);
	commitState();
	draw();
}

// --- Save / Load JSON ---
function saveJSON() {
	const data = serializeFSM();
	writeStorage('fsm', data);
	const blob = new Blob([data], { type: 'application/json' });
	const url = URL.createObjectURL(blob);
	const a = document.createElement('a');
	a.href = url;
	a.download = 'fsm_project.json';
	a.click();
	URL.revokeObjectURL(url);
}

function loadJSON(e) {
	const fileInput = e.target;
	const file = fileInput.files && fileInput.files[0];
	if(!file) return;
	const reader = new FileReader();
	reader.onload = function(evt) {
		try {
			const parsed = deserializeFSM(evt.target.result);
			if(!parsed) {
				throw new Error('File is empty.');
			}
			stopSimulation();
			applyDeserializedFSM(parsed);
			selectedObject = null;
			currentLink = null;
			movingObject = false;
			syncMobileTextInput(false);
			commitState();
			draw();
		} catch(err) {
			alert('Could not load JSON file: ' + (err && err.message ? err.message : 'Invalid format.'));
		}
	};
	reader.readAsText(file);
	fileInput.value = '';
}

// --- Transition Helpers ---
function isEpsilonSymbol(symbol) {
	const s = (symbol || '').trim();
	const lower = s.toLowerCase();
	return s === '' || lower === '\\epsilon' || s === 'ε' || lower === '\\lambda' || s === 'λ';
}

function getTransitionSymbols(link) {
	const raw = (link.text || '').trim();
	if(raw === '') return [''];
	return raw.split(',').map(function(s) { return s.trim(); });
}

function getOutgoingTransitions(node) {
	const result = [];
	for(let link of links) {
		if(link instanceof Link && link.nodeA === node) {
			result.push({ link: link, target: link.nodeB });
		} else if(link instanceof SelfLink && link.node === node) {
			result.push({ link: link, target: node });
		}
	}
	return result;
}

function setValidationMessage(text, color) {
	const msgEl = document.getElementById('validation-msg');
	if(!msgEl) return;
	msgEl.innerText = text;
	msgEl.style.color = color || '';
}

// --- Validation (DFA vs NFA) ---
function validateFSM() {
	if(nodes.length === 0) {
		setValidationMessage('Add some states first!', '#94a3b8');
		return;
	}

	let isNFA = false;
	const reasons = [];

	const startNodes = new Set();
	for(let link of links) {
		if(link instanceof StartLink && link.node) {
			startNodes.add(link.node);
		}
	}
	if(startNodes.size > 1) {
		isNFA = true;
		reasons.push('multiple start states');
	}

	let hasEpsilon = false;
	let hasDuplicate = false;

	for(let node of nodes) {
		const seenSymbols = new Set();
		const outgoing = getOutgoingTransitions(node);
		for(let entry of outgoing) {
			const symbols = getTransitionSymbols(entry.link);
			for(let sym of symbols) {
				if(isEpsilonSymbol(sym)) {
					isNFA = true;
					hasEpsilon = true;
				} else {
					const normalized = convertLatexShortcuts(sym);
					if(seenSymbols.has(normalized)) {
						isNFA = true;
						hasDuplicate = true;
					}
					seenSymbols.add(normalized);
				}
			}
		}
	}

	if(hasEpsilon) reasons.push('epsilon/empty transition');
	if(hasDuplicate) reasons.push('multiple transitions on same symbol');

	const startTip = startNodes.size === 0 ? ' (No start state set)' : '';

	if(isNFA) {
		setValidationMessage('Status: Nondeterministic Finite Automaton (NFA) — ' + reasons.join(', ') + startTip, '#f59e0b');
	} else {
		setValidationMessage('Status: Deterministic Finite Automaton (DFA)' + startTip, '#10b981');
	}
}

// --- Simulate (supports both DFA and NFA with epsilon transitions) ---
function epsilonClosure(initialNodes) {
	const visited = new Set(initialNodes);
	const queue = Array.from(initialNodes);

	while(queue.length > 0) {
		const node = queue.shift();
		const outgoing = getOutgoingTransitions(node);
		for(let entry of outgoing) {
			const symbols = getTransitionSymbols(entry.link);
			if(symbols.some(isEpsilonSymbol) && !visited.has(entry.target)) {
				visited.add(entry.target);
				queue.push(entry.target);
			}
		}
	}

	return visited;
}

function simulateFSM() {
	stopSimulation();

	if(nodes.length === 0) {
		setValidationMessage('Add some states first!', '#94a3b8');
		alert('Add some states first! (Double-click / double-tap the canvas)');
		return;
	}

	const input = prompt('Enter a string to simulate:');
	if(input === null) return;

	const startNodes = [];
	for(let link of links) {
		if(link instanceof StartLink && link.node && !startNodes.includes(link.node)) {
			startNodes.push(link.node);
		}
	}

	let usedFallbackStart = false;
	if(startNodes.length === 0) {
		startNodes.push(nodes[0]);
		usedFallbackStart = true;
	}

	selectedObject = null;
	syncMobileTextInput(false);

	let currentStates = epsilonClosure(startNodes);
	let i = 0;

	function scheduleStep(fn, delay) {
		const id = setTimeout(fn, delay);
		simulationTimers.push(id);
	}

	function step() {
		simulatedObjects = new Set(currentStates);
		draw();

		if(i >= input.length) {
			scheduleStep(function() {
				const accepted = Array.from(currentStates).some(function(n) { return n.isAcceptState; });
				stopSimulation();
				if(accepted) {
					setValidationMessage('Simulation: "' + input + '" ACCEPTED!', '#10b981');
					alert('String ACCEPTED!');
				} else {
					setValidationMessage('Simulation: "' + input + '" REJECTED!', '#ef4444');
					alert('String REJECTED!');
				}
			}, 500);
			return;
		}

		const char = input[i];
		const prefix = usedFallbackStart && i === 0 ? ' (using first state)' : '';
		setValidationMessage('Simulating "' + input + '" — step ' + (i + 1) + '/' + input.length + " ('" + char + "')" + prefix, '#c084fc');

		const nextDirectStates = new Set();
		const activeLinks = new Set();

		for(let node of currentStates) {
			const outgoing = getOutgoingTransitions(node);
			for(let entry of outgoing) {
				const symbols = getTransitionSymbols(entry.link);
				const matches = symbols.some(function(sym) {
					return !isEpsilonSymbol(sym) && (sym === char || convertLatexShortcuts(sym) === char);
				});
				if(matches) {
					nextDirectStates.add(entry.target);
					activeLinks.add(entry.link);
				}
			}
		}

		if(nextDirectStates.size === 0) {
			const stateNames = Array.from(currentStates).map(function(n) { return n.text || '(unnamed)'; }).join(', ');
			const reason = "Rejected: No outgoing arrow labeled '" + char + "' from state(s) " + stateNames + '.';
			stopSimulation();
			setValidationMessage(reason, '#ef4444');
			alert(reason);
			return;
		}

		scheduleStep(function() {
			simulatedObjects = new Set(activeLinks);
			draw();
			scheduleStep(function() {
				currentStates = epsilonClosure(nextDirectStates);
				i++;
				step();
			}, 500);
		}, 500);
	}

	step();
}

// --- Initialization ---
let initialized = false;

function init() {
	if(initialized) return;
	initialized = true;

	canvas = document.getElementById('canvas');
	if(!canvas) return;

	if(isTouchDevice()) {
		ensureMobileTextInput();
		var arrowBtn = document.getElementById('btnArrowMode');
		if(arrowBtn) arrowBtn.style.display = '';
	}

	restoreBackup();
	pushHistory();
	draw();
	startRenderLoop();

	function handlePointerMove(mouse) {
		if(currentLink != null) {
			var targetNode = selectObject(mouse.x, mouse.y);
			if(!(targetNode instanceof Node)) {
				targetNode = null;
			}

			if(selectedObject == null) {
				if(targetNode != null) {
					currentLink = new StartLink(targetNode, originalClick);
				} else {
					currentLink = new TemporaryLink(originalClick, mouse);
				}
			} else {
				if(targetNode == selectedObject) {
					currentLink = new SelfLink(selectedObject, mouse);
				} else if(targetNode != null) {
					currentLink = new Link(selectedObject, targetNode);
				} else {
					currentLink = new TemporaryLink(selectedObject.closestPointOnCircle(mouse.x, mouse.y), mouse);
				}
			}
			draw();
		}

		if(movingObject && selectedObject != null) {
			selectedObject.setAnchorPoint(mouse.x, mouse.y);
			if(selectedObject instanceof Node) {
				snapNode(selectedObject);
			}
			draw();
		}
	}

	canvas.onmousedown = function(e) {
		stopSimulation();
		canvas.focus();
		var mouse = crossBrowserRelativeMousePos(e);
		var isShift = shift || e.shiftKey || !!window._touchArrowMode;
		selectedObject = selectObject(mouse.x, mouse.y);
		movingObject = false;
		originalClick = mouse;

		if(selectedObject != null) {
			if(isShift && selectedObject instanceof Node) {
				currentLink = new SelfLink(selectedObject, mouse);
			} else {
				movingObject = true;
				if(selectedObject.setMouseStart) {
					selectedObject.setMouseStart(mouse.x, mouse.y);
				}
			}
			resetCaret();
		} else if(isShift) {
			currentLink = new TemporaryLink(mouse, mouse);
		}
		syncMobileTextInput(false);
		draw();

		if(canvasHasFocus()) {
			// disable drag-and-drop only if the canvas is already focused
			return false;
		} else {
			// otherwise, let the browser switch the focus away from wherever it was
			resetCaret();
			return true;
		}
	};

	canvas.ondblclick = function(e) {
		stopSimulation();
		canvas.focus();
		var mouse = crossBrowserRelativeMousePos(e);
		selectedObject = selectObject(mouse.x, mouse.y);

		if(selectedObject == null) {
			selectedObject = new Node(mouse.x, mouse.y);
			nodes.push(selectedObject);
			resetCaret();
			syncMobileTextInput(false);
			commitState();
			draw();
		} else if(selectedObject instanceof Node) {
			selectedObject.isAcceptState = !selectedObject.isAcceptState;
			syncMobileTextInput(false);
			commitState();
			draw();
		}
	};

	window.addEventListener('mousemove', function(e) {
		if(currentLink == null && !movingObject) return;
		var mouse = crossBrowserRelativeMousePos(e);
		handlePointerMove(mouse);
	});

	window.addEventListener('mouseup', function() {
		if(!movingObject && currentLink == null) return;
		var wasMoving = movingObject;
		movingObject = false;

		if(currentLink != null) {
			if(!(currentLink instanceof TemporaryLink)) {
				selectedObject = currentLink;
				links.push(currentLink);
				resetCaret();
				syncMobileTextInput(false);
				commitState();
			}
			currentLink = null;
			draw();
		} else if(wasMoving) {
			commitState();
		}
	});

	// ---- Touch Support ----
	var lastTapTime = 0;
	var lastTapPos = null;
	var touchStartObject = null;
	var touchStartedArrow = false;
	var touchDidMove = false;

	function getTouchPos(touch) {
		var rect = canvas.getBoundingClientRect();
		var scaleX = canvas.width / (rect.width || 1);
		var scaleY = canvas.height / (rect.height || 1);
		return {
			'x': (touch.clientX - rect.left) * scaleX,
			'y': (touch.clientY - rect.top) * scaleY
		};
	}

	function resetTouchState() {
		movingObject = false;
		currentLink = null;
		touchStartObject = null;
		touchStartedArrow = false;
		touchDidMove = false;
	}

	canvas.addEventListener('touchstart', function(e) {
		e.preventDefault();
		stopSimulation();
		var touch = e.changedTouches[0];
		if(!touch) return;
		var mouse = getTouchPos(touch);

		// Double-tap to add state / toggle accept (only when not in Arrow Mode and near previous tap)
		var now = Date.now();
		var withinDoubleTapDist = false;
		if(lastTapPos) {
			var tapDx = mouse.x - lastTapPos.x;
			var tapDy = mouse.y - lastTapPos.y;
			withinDoubleTapDist = (tapDx * tapDx + tapDy * tapDy) <= 1600; // 40px radius
		}
		var doubleTap = !shift && e.touches.length === 1 && (now - lastTapTime) < 300 && withinDoubleTapDist;

		if(doubleTap) {
			lastTapTime = 0;
			lastTapPos = null;
			resetTouchState();
			selectedObject = selectObject(mouse.x, mouse.y);
			if(selectedObject == null) {
				selectedObject = new Node(mouse.x, mouse.y);
				nodes.push(selectedObject);
				resetCaret();
				syncMobileTextInput(true);
				commitState();
				draw();
			} else if(selectedObject instanceof Node) {
				selectedObject.isAcceptState = !selectedObject.isAcceptState;
				syncMobileTextInput(true);
				commitState();
				draw();
			}
			return;
		}

		lastTapTime = now;
		lastTapPos = mouse;

		selectedObject = selectObject(mouse.x, mouse.y);
		movingObject = false;
		originalClick = mouse;
		touchStartObject = selectedObject;
		touchStartedArrow = !!(shift && selectedObject instanceof Node);
		touchDidMove = false;

		if(selectedObject != null) {
			if(shift && selectedObject instanceof Node) {
				currentLink = new SelfLink(selectedObject, mouse);
			} else {
				movingObject = true;
				if(selectedObject.setMouseStart) {
					selectedObject.setMouseStart(mouse.x, mouse.y);
				}
			}
			resetCaret();
		} else if(shift) {
			currentLink = new TemporaryLink(mouse, mouse);
		}
		syncMobileTextInput(false);
		draw();
	}, { passive: false });

	canvas.addEventListener('touchmove', function(e) {
		e.preventDefault();
		var touch = e.changedTouches[0];
		if(!touch) return;
		var mouse = getTouchPos(touch);
		if(originalClick) {
			var moveDx = mouse.x - originalClick.x;
			var moveDy = mouse.y - originalClick.y;
			if(moveDx * moveDx + moveDy * moveDy > 36) {
				touchDidMove = true;
				lastTapTime = 0;
				lastTapPos = null;
			}
		}

		handlePointerMove(mouse);
	}, { passive: false });

	canvas.addEventListener('touchend', function(e) {
		e.preventDefault();
		var wasMoving = movingObject;
		movingObject = false;
		var touch = e.changedTouches[0];
		var mouse = touch ? getTouchPos(touch) : originalClick;

		if(currentLink != null) {
			if(touchStartedArrow && touchStartObject instanceof Node) {
				var targetNode = mouse ? selectObject(mouse.x, mouse.y) : null;
				if(!(targetNode instanceof Node)) {
					targetNode = null;
				}
				if(targetNode == touchStartObject || targetNode == null || !touchDidMove) {
					currentLink = new SelfLink(touchStartObject, mouse || originalClick);
				}
			}
			if(!(currentLink instanceof TemporaryLink)) {
				selectedObject = currentLink;
				links.push(currentLink);
				resetCaret();
				syncMobileTextInput(true);
				commitState();
			}
			currentLink = null;
			draw();
		} else {
			if(wasMoving && touchDidMove) {
				commitState();
			}
			if(!touchDidMove) {
				syncMobileTextInput(true);
			}
		}
		touchStartObject = null;
		touchStartedArrow = false;
		touchDidMove = false;

		// Auto-reset arrow mode after gesture
		if(window._touchArrowMode) {
			setArrowMode(false);
		}
	}, { passive: false });

	canvas.addEventListener('touchcancel', function() {
		resetTouchState();
		if(window._touchArrowMode) {
			setArrowMode(false);
		}
		draw();
	});

	// ---- Keyboard Support ----
	document.addEventListener('keydown', function(e) {
		if(e.key === 'Shift') {
			shift = true;
			return;
		}

		if(document.activeElement === mobileTextInput) {
			return;
		}

		if(!canvasHasFocus()) {
			return;
		}

		// Undo / Redo keyboard shortcuts
		if((e.ctrlKey || e.metaKey) && !e.altKey) {
			var lowerKey = e.key.toLowerCase();
			if(lowerKey === 'z') {
				e.preventDefault();
				if(e.shiftKey) {
					redo();
				} else {
					undo();
				}
				return;
			}
			if(lowerKey === 'y') {
				e.preventDefault();
				redo();
				return;
			}
		}

		if(e.key === 'Escape') {
			if(selectedObject != null) {
				selectedObject = null;
				syncMobileTextInput(false);
				draw();
			}
			return;
		}

		if(e.key === 'Backspace') {
			if(selectedObject != null && 'text' in selectedObject) {
				stopSimulation();
				selectedObject.text = selectedObject.text.slice(0, -1);
				syncMobileTextInput(false);
				commitState();
				resetCaret();
				draw();
			}
			e.preventDefault();
			return;
		}

		if(e.key === 'Delete') {
			if(selectedObject != null) {
				deleteSelectedObject();
				e.preventDefault();
			}
			return;
		}

		if(!e.isComposing && e.key.length === 1 && !e.metaKey && !e.altKey && !e.ctrlKey && selectedObject != null && 'text' in selectedObject) {
			stopSimulation();
			selectedObject.text += e.key;
			syncMobileTextInput(false);
			commitState();
			resetCaret();
			draw();
			e.preventDefault();
		}
	});

	document.addEventListener('keyup', function(e) {
		if(e.key === 'Shift' && !window._touchArrowMode) {
			shift = false;
		}
	});

	window.addEventListener('blur', function() {
		if(!window._touchArrowMode) {
			shift = false;
		}
	});

	// ---- Responsive Canvas Sizing ----
	function resizeCanvas() {
		var container = canvas.parentElement;
		if(!container) return;
		var containerStyle = window.getComputedStyle(container);
		var paddingX = parseFloat(containerStyle.paddingLeft) + parseFloat(containerStyle.paddingRight);
		var availW = Math.max(0, container.clientWidth - paddingX);
		var cssWidth = Math.min(800, availW || Math.max(200, window.innerWidth - 20));
		canvas.style.width = cssWidth + 'px';
		canvas.style.height = (cssWidth * 0.75) + 'px';
	}
	requestAnimationFrame(resizeCanvas);
	window.addEventListener('resize', resizeCanvas);

	// ---- UI Button Bindings ----
	var btnUndo = document.getElementById('btnUndo');
	var btnRedo = document.getElementById('btnRedo');
	var btnDelete = document.getElementById('btnDelete');
	var btnValidate = document.getElementById('btnValidate');
	var btnSimulate = document.getElementById('btnSimulate');
	var btnArrowMode = document.getElementById('btnArrowMode');
	var btnExportPNG = document.getElementById('btnExportPNG');
	var btnExportSVG = document.getElementById('btnExportSVG');
	var btnExportLaTeX = document.getElementById('btnExportLaTeX');
	var btnSaveJSON = document.getElementById('btnSaveJSON');
	var btnLoadJSON = document.getElementById('btnLoadJSON');
	var fileInput = document.getElementById('fileInput');
	var outputEl = document.getElementById('output');

	if(btnUndo) btnUndo.onclick = undo;
	if(btnRedo) btnRedo.onclick = redo;
	if(btnDelete) btnDelete.onclick = deleteSelectedObject;
	if(btnValidate) btnValidate.onclick = validateFSM;
	if(btnSimulate) btnSimulate.onclick = simulateFSM;
	if(btnExportPNG) btnExportPNG.onclick = saveAsPNG;
	if(btnExportSVG) btnExportSVG.onclick = saveAsSVG;
	if(btnExportLaTeX) btnExportLaTeX.onclick = saveAsLaTeX;
	if(btnSaveJSON) btnSaveJSON.onclick = saveJSON;
	if(btnLoadJSON && fileInput) btnLoadJSON.onclick = function() { fileInput.click(); };
	if(fileInput) fileInput.onchange = loadJSON;
	if(btnArrowMode) {
		btnArrowMode.addEventListener('click', function() {
			setArrowMode(!window._touchArrowMode);
		});
	}
	if(outputEl) {
		outputEl.addEventListener('input', function() {
			outputEl.classList.toggle('active', outputEl.value.trim() !== '');
		});
	}
}

// Bind to window for ES Module environment
window.saveAsPNG = saveAsPNG;
window.saveAsSVG = saveAsSVG;
window.saveAsLaTeX = saveAsLaTeX;
window.undo = undo;
window.redo = redo;
window.deleteSelectedObject = deleteSelectedObject;
window.validateFSM = validateFSM;
window.simulateFSM = simulateFSM;
window.saveJSON = saveJSON;

if(document.readyState === 'loading') {
	document.addEventListener('DOMContentLoaded', init);
} else {
	init();
}
