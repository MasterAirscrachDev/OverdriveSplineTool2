/**
 * Track Generator for Overdrive Splines
 * Generates SVG track encoding patterns along spline paths
 * All measurements in millimeters (mm)
 */

// ============================================
// Track Constants
// ============================================
const TRACK = {
  BARS: 7,                    // 7-bit binary encoding
  BLOCK_LENGTH: 10,           // Length per encoded bit (mm)
  LANE_SPACING: 8,            // Distance between lane centers (mm)
  BORDER_WIDTH: 17,           // Track border thickness (mm)
  TRANSITION_BLOCK_LENGTH: 10, // Start/end transition blocks (mm)
  LANE_WIDTH: 1,              // Standard lane line width (mm)
  LOCATION_UNITS: 14,         // 7 bars + 7 spaces = 14 units
  RESET_UNITS: 2,             // space + bar = 2 units
  // NOTE: Odd value - seems like lane spacing should account for 1mm lane width
  LANE_OFFSET_SPACING: 9      // LANE_SPACING + 1 = 9mm between lane centers
};

// Derived constants
TRACK.LOCATION_LENGTH = TRACK.LOCATION_UNITS * TRACK.BLOCK_LENGTH; // 140mm
TRACK.RESET_LENGTH = TRACK.RESET_UNITS * TRACK.BLOCK_LENGTH;       // 20mm

// ============================================
// Track Generator Class
// ============================================
class TrackGenerator {
  constructor() {
    this.viewMode = 'simple'; // 'spline', 'simple', or 'full'
  }

  // ============================================
  // Curve Mathematics
  // ============================================
  
  /**
   * Get point on curve at parameter t (0 to 1)
   * @param {PathElement} path - Path element with curveType and points
   * @param {number} t - Parameter from 0 to 1
   * @returns {{x: number, y: number}} Point coordinates
   */
  getPointOnCurve(path, t) {
    const p = path.points;
    
    if (path.curveType === 'linear' && p.length >= 2) {
      return {
        x: p[0].x + t * (p[1].x - p[0].x),
        y: p[0].y + t * (p[1].y - p[0].y)
      };
    }
    
    if (path.curveType === 'bezier' && p.length >= 4) {
      const mt = 1 - t;
      const mt2 = mt * mt;
      const mt3 = mt2 * mt;
      const t2 = t * t;
      const t3 = t2 * t;
      
      return {
        x: mt3 * p[0].x + 3 * mt2 * t * p[1].x + 3 * mt * t2 * p[2].x + t3 * p[3].x,
        y: mt3 * p[0].y + 3 * mt2 * t * p[1].y + 3 * mt * t2 * p[2].y + t3 * p[3].y
      };
    }
    
    if (path.curveType === 'quadratic' && p.length >= 3) {
      const mt = 1 - t;
      const mt2 = mt * mt;
      const t2 = t * t;
      
      return {
        x: mt2 * p[0].x + 2 * mt * t * p[1].x + t2 * p[2].x,
        y: mt2 * p[0].y + 2 * mt * t * p[1].y + t2 * p[2].y
      };
    }
    
    return { x: 0, y: 0 };
  }

  /**
   * Get normalized tangent (direction) at parameter t
   * @param {PathElement} path - Path element
   * @param {number} t - Parameter from 0 to 1
   * @returns {{x: number, y: number}} Normalized tangent vector
   */
  getTangentOnCurve(path, t) {
    const p = path.points;
    let dx, dy;
    
    if (path.curveType === 'linear' && p.length >= 2) {
      dx = p[1].x - p[0].x;
      dy = p[1].y - p[0].y;
    } else if (path.curveType === 'bezier' && p.length >= 4) {
      const mt = 1 - t;
      const mt2 = mt * mt;
      const t2 = t * t;
      
      // Derivative of cubic Bezier
      dx = -3 * mt2 * p[0].x + 3 * mt2 * p[1].x - 6 * mt * t * p[1].x + 
           6 * mt * t * p[2].x - 3 * t2 * p[2].x + 3 * t2 * p[3].x;
      dy = -3 * mt2 * p[0].y + 3 * mt2 * p[1].y - 6 * mt * t * p[1].y + 
           6 * mt * t * p[2].y - 3 * t2 * p[2].y + 3 * t2 * p[3].y;
    } else if (path.curveType === 'quadratic' && p.length >= 3) {
      const mt = 1 - t;
      
      // Derivative of quadratic Bezier
      dx = 2 * mt * (p[1].x - p[0].x) + 2 * t * (p[2].x - p[1].x);
      dy = 2 * mt * (p[1].y - p[0].y) + 2 * t * (p[2].y - p[1].y);
    } else {
      dx = 1;
      dy = 0;
    }
    
    const length = Math.sqrt(dx * dx + dy * dy);
    return length > 0 ? { x: dx / length, y: dy / length } : { x: 1, y: 0 };
  }

  /**
   * Calculate arc length of centerline curve
   * @param {PathElement} path - Path element
   * @param {number} samples - Number of samples for approximation
   * @returns {number} Arc length in mm
   */
  calculateArcLength(path, samples = 100) {
    let length = 0;
    let prevPoint = this.getPointOnCurve(path, 0);
    
    for (let i = 1; i <= samples; i++) {
      const t = i / samples;
      const point = this.getPointOnCurve(path, t);
      
      const dx = point.x - prevPoint.x;
      const dy = point.y - prevPoint.y;
      length += Math.sqrt(dx * dx + dy * dy);
      
      prevPoint = point;
    }
    
    return length;
  }
  
  /**
   * Calculate arc length of an offset path (for outer/inner lanes on curves)
   * @param {PathElement} path - Path element
   * @param {number} offset - Perpendicular offset from centerline (mm)
   * @param {number} samples - Number of samples for approximation
   * @returns {number} Arc length in mm
   */
  calculateOffsetArcLength(path, offset, samples = 100) {
    let length = 0;
    let prevPoint = null;
    
    for (let i = 0; i <= samples; i++) {
      const t = i / samples;
      const point = this.getPointOnCurve(path, t);
      const tangent = this.getTangentOnCurve(path, t);
      
      // Perpendicular (normal) vector
      const normal = { x: -tangent.y, y: tangent.x };
      
      const offsetPoint = {
        x: point.x + normal.x * offset,
        y: point.y + normal.y * offset
      };
      
      if (prevPoint) {
        const dx = offsetPoint.x - prevPoint.x;
        const dy = offsetPoint.y - prevPoint.y;
        length += Math.sqrt(dx * dx + dy * dy);
      }
      
      prevPoint = offsetPoint;
    }
    
    return length;
  }

  /**
   * Generate SVG path data for an offset curve
   * @param {PathElement} path - Path element
   * @param {number} offset - Perpendicular offset (mm)
   * @param {number} samples - Number of line segments
   * @returns {string} SVG path data
   */
  generateOffsetPath(path, offset, samples = 100) {
    let pathData = '';
    
    for (let i = 0; i <= samples; i++) {
      const t = i / samples;
      const point = this.getPointOnCurve(path, t);
      const tangent = this.getTangentOnCurve(path, t);
      
      const normal = { x: -tangent.y, y: tangent.x };
      const offsetPoint = {
        x: point.x + normal.x * offset,
        y: point.y + normal.y * offset
      };
      
      pathData += i === 0 
        ? `M ${offsetPoint.x} ${offsetPoint.y}` 
        : ` L ${offsetPoint.x} ${offsetPoint.y}`;
    }
    
    return pathData;
  }

  // ============================================
  // Layout Calculation
  // ============================================

  /**
   * Calculate optimal layout for locations and reset blocks
   * @param {PathElement} path - Path element
   * @param {number|null} arcLength - Pre-calculated arc length or null
   * @returns {Object} Layout configuration
   */
  calculateOptimalLayout(path, arcLength = null) {
    if (arcLength === null) {
      arcLength = this.calculateArcLength(path);
    }
    
    // NOTE: Odd value - 2.2mm delta seems to be a floating-point safety margin
    const delta = 2.2;
    
    // Available length after accounting for transition blocks
    const transitionLength = path.isSingle ? 0 : (TRACK.TRANSITION_BLOCK_LENGTH * 2);
    const availableLength = arcLength - transitionLength + delta;
    
    // Calculate how many locations and reset blocks fit
    let locations = 0;
    let resetBlocksBetween = 0;
    let encodedLength = 0;
    
    // Add first location if possible
    if (availableLength >= TRACK.LOCATION_LENGTH) {
      locations++;
      encodedLength += TRACK.LOCATION_LENGTH;
      
      // Add more locations with reset blocks between them
      while (availableLength - encodedLength > TRACK.LOCATION_LENGTH + TRACK.RESET_LENGTH) {
        resetBlocksBetween++;
        encodedLength += TRACK.RESET_LENGTH;
        locations++;
        encodedLength += TRACK.LOCATION_LENGTH;
      }
    }

    let remainingSpace = availableLength - encodedLength;

    // NOTE: Odd value - 145mm threshold seems to be LOCATION_LENGTH + 5mm tolerance
    if (remainingSpace > 145) {
      resetBlocksBetween++;
      encodedLength += TRACK.RESET_LENGTH;
      locations++;
      encodedLength += TRACK.LOCATION_LENGTH;
    }

    remainingSpace = availableLength - encodedLength;

    // Calculate additional reset blocks that fit in remaining space
    let additionalResets = Math.floor(remainingSpace / TRACK.RESET_LENGTH);
    
    // NOTE: Odd value - 37.5mm threshold seems to be compensating for sizing errors
    if (additionalResets === 1 && remainingSpace > 37.5) {
      additionalResets++;
    }
    
    // Split resets between start and end (extra goes to start)
    const resetPadding = Math.ceil(additionalResets / 2);
    const endResetPadding = Math.max(0, Math.floor(additionalResets / 2));
    
    // NOTE: Subtracting 10 from encoded length seems like an off-by-one adjustment
    encodedLength += ((resetPadding + endResetPadding) * TRACK.RESET_LENGTH) - 10;
    
    // Center content by splitting remaining space
    const finalRemainingSpace = availableLength - encodedLength;
    const startGap = (finalRemainingSpace / 2) - delta;
    
    // Start offset includes transition block length
    const transitionBlockLength = path.isSingle ? 0 : TRACK.TRANSITION_BLOCK_LENGTH;
    const startOffset = transitionBlockLength + startGap;
    
    // DEBUG: Check for suspect values
    if (startGap < 0) {
      console.warn(`[TrackGenerator] SUSPECT: calculateOptimalLayout startGap is negative (${startGap.toFixed(2)}mm). This may cause dash pattern issues. ArcLength=${arcLength.toFixed(2)}mm, EncodedLength=${encodedLength.toFixed(2)}mm`);
    }
    if (startOffset < 0) {
      console.warn(`[TrackGenerator] SUSPECT: calculateOptimalLayout startOffset is negative (${startOffset.toFixed(2)}mm). Pattern may not render correctly.`);
    }
    if (locations === 0) {
      console.warn(`[TrackGenerator] SUSPECT: calculateOptimalLayout has 0 locations. Path may be too short. ArcLength=${arcLength.toFixed(2)}mm, AvailableLength=${availableLength.toFixed(2)}mm`);
    }
    
    return { 
      locations,
      resetBlocksBetween,
      resetPadding,
      endResetPadding,
      startOffset
    };
  }

  /**
   * Calculate perpendicular offset for a lane index
   * @param {number} laneIndex - Lane index (0-based)
   * @param {number} totalLanes - Total number of lanes
   * @returns {number} Offset from centerline (mm)
   */
  calculateLaneOffset(laneIndex, totalLanes) {
    const centerIndex = (totalLanes - 1) / 2;
    return (laneIndex - centerIndex) * TRACK.LANE_OFFSET_SPACING;
  }

  // ============================================
  // Tag Array Generation
  // ============================================

  /**
   * Generate tag array describing the encoding pattern
   * @param {number} locations - Number of location blocks
   * @param {number} resetBlocksBetween - Reset blocks between locations
   * @param {number} startResetPadding - Reset blocks at start
   * @param {number} endResetPadding - Reset blocks at end
   * @returns {string[]} Array of tags: 'RS', 'R', 'L'
   */
  generateTagArray(locations, resetBlocksBetween, startResetPadding, endResetPadding) {
    const tags = [];
    
    // Start reset blocks
    for (let i = 0; i < startResetPadding; i++) {
      tags.push(i === 0 ? 'RS' : 'R'); // RS = Reset Start (bar only), R = Reset (space + bar)
    }
    
    // Location blocks with reset blocks between
    let resetsAdded = 0;
    for (let i = 0; i < locations; i++) {
      tags.push('L'); // L = Location (7 spaces + 7 bars = 140mm)
      
      if (i < locations - 1 && resetsAdded < resetBlocksBetween) {
        tags.push('R');
        resetsAdded++;
      }
    }
    
    // End reset blocks
    for (let i = 0; i < endResetPadding; i++) {
      tags.push('R');
    }
    
    return tags;
  }

  // ============================================
  // Pattern Generation
  // ============================================

  /**
   * Create transition pattern (blocks at start and end)
   * @param {number} arcLength - Length of path
   * @param {boolean} inverted - If true, draw middle instead of ends
   * @returns {string} SVG stroke-dasharray
   */
  createTransitionPattern(arcLength, inverted = false) {
    const middleGap = arcLength - (TRACK.TRANSITION_BLOCK_LENGTH * 2);
    
    // DEBUG: Check for suspect values
    if (middleGap < 0) {
      console.warn(`[TrackGenerator] SUSPECT: createTransitionPattern middleGap is negative (${middleGap.toFixed(2)}mm). ArcLength=${arcLength.toFixed(2)}mm is too short for transition blocks.`);
    }
    if (!isFinite(middleGap) || isNaN(middleGap)) {
      console.error(`[TrackGenerator] ERROR: createTransitionPattern middleGap is invalid: ${middleGap}`);
      return '0'; // Fallback to avoid SVG errors
    }
    
    if (inverted) {
      // Skip start, draw middle, skip end
      return `0 ${TRACK.TRANSITION_BLOCK_LENGTH} ${Math.max(0, middleGap)} ${TRACK.TRANSITION_BLOCK_LENGTH}`;
    }
    // Draw start, skip middle, draw end
    return `${TRACK.TRANSITION_BLOCK_LENGTH} ${Math.max(0, middleGap)} ${TRACK.TRANSITION_BLOCK_LENGTH}`;
  }

  /**
   * Create full encoding pattern from tag array
   * @param {string[]} tagArray - Array of tags
   * @param {string} type - 'R' (reset), 'S' (segment), 'L' (location), 'A' (always on)
   * @param {number} value - Starting value for encoding
   * @param {number} startOffset - Initial offset
   * @param {number} scale - Scale factor for longer edge
   * @returns {string} SVG stroke-dasharray
   */
  createFullPattern(tagArray, type, value, startOffset, scale = 1.0) {
    // Adjust offset if first tag is a location (skip initial space)
    const adjustedOffset = (tagArray.length > 0 && tagArray[0] === 'L') 
      ? startOffset - TRACK.BLOCK_LENGTH 
      : startOffset;
    
    // DEBUG: Check for suspect values
    if (adjustedOffset < 0) {
      console.warn(`[TrackGenerator] SUSPECT: createFullPattern adjustedOffset is negative (${adjustedOffset.toFixed(2)}mm). Type=${type}, StartOffset=${startOffset.toFixed(2)}mm. Pattern may break.`);
    }
    if (!isFinite(scale) || scale <= 0) {
      console.error(`[TrackGenerator] ERROR: createFullPattern scale is invalid: ${scale}`);
      scale = 1.0; // Fallback
    }
    if (tagArray.length === 0) {
      console.warn(`[TrackGenerator] SUSPECT: createFullPattern tagArray is empty. No encoding pattern will be generated.`);
    }
    
    let pattern = `0, ${Math.max(0, adjustedOffset * scale)}`;
    
    for (const tag of tagArray) {
      if (tag === 'RS') {
        // Reset Start: bar only (10mm)
        const show = (type !== 'S' && type !== 'L');
        pattern += show 
          ? `, ${TRACK.BLOCK_LENGTH * scale}, 0` 
          : `, 0, ${TRACK.BLOCK_LENGTH * scale}`;
      } else if (tag === 'R') {
        // Reset: space (10mm) + bar (10mm)
        const show = (type !== 'S' && type !== 'L');
        pattern += show 
          ? `, 0, ${TRACK.BLOCK_LENGTH * scale}, ${TRACK.BLOCK_LENGTH * scale}, 0` 
          : `, 0, ${TRACK.BLOCK_LENGTH * 2 * scale}`;
      } else if (tag === 'L') {
        // Location: 7-bit binary encoding (140mm)
        const encodedValue = (type === 'A') ? 127 : value;
        pattern += ', ' + this.createBinaryPattern(encodedValue, scale);
        
        if (type === 'L') {
          value++; // Increment location ID
        }
      }
    }
    
    return pattern;
  }

  /**
   * Create 7-bit binary pattern
   * @param {number} value - 7-bit value (0-127)
   * @param {number} scale - Scale factor
   * @returns {string} SVG stroke-dasharray segment
   */
  createBinaryPattern(value, scale = 1.0) {
    const bits = [];
    for (let i = 6; i >= 0; i--) {
      bits.push((value >> i) & 1);
    }
    
    let pattern = '';
    for (const bit of bits) {
      if (bit === 1) {
        // Skip space, draw bar
        pattern += `0, ${TRACK.BLOCK_LENGTH * scale}, ${TRACK.BLOCK_LENGTH * scale}, 0, `;
      } else {
        // Skip space and bar
        pattern += `0, ${TRACK.BLOCK_LENGTH * 2 * scale}, `;
      }
    }
    
    return pattern.slice(0, -2); // Remove trailing ', '
  }

  // ============================================
  // Track Lane Generation
  // ============================================

  /**
   * Generate all track lanes for a path
   * @param {PathElement} path - Path element
   * @returns {SVGGElement|null} SVG group containing all lanes
   */
  generateTrackLanes(path) {
    if (this.viewMode === 'spline') return null;
    
    const group = document.createElementNS("http://www.w3.org/2000/svg", "g");
    group.setAttribute('class', 'track-lanes');
    
    // Single segments render as a single line only - no multiple lanes, borders, or transitions
    if (path.isSingle) {
      this.generateSingleSegment(group, path);
      return group;
    }
    
    const totalLanes = path.lanes + (path.paddingLanes * 2);
    let cumulativeLocationCount = 0;
    
    // Generate first transition block (before first lane)
    // NOTE: Odd calculation - laneHeight offset seems to use totalLanes-1 for first lane
    const firstLaneOffset = this.calculateLaneOffset(totalLanes - 1, totalLanes);
    // NOTE: Odd value - 0.5mm adjustment
    const firstTransitionOffset = firstLaneOffset + (TRACK.LANE_SPACING / 2) + 0.5;
    this.generateTransitionBlock(group, path, firstTransitionOffset);

    // Generate each lane
    for (let laneIndex = 0; laneIndex < totalLanes; laneIndex++) {
      const isPadding = laneIndex < path.paddingLanes || 
                        laneIndex >= totalLanes - path.paddingLanes;
      const laneOffset = this.calculateLaneOffset(laneIndex, totalLanes);
      
      if (isPadding) {
        this.generatePaddingLane(group, path, laneIndex, laneOffset);
      } else {
        const laneLocations = this.generateDataLane(
          group, path, laneIndex, laneOffset, cumulativeLocationCount
        );
        cumulativeLocationCount += laneLocations;
      }

      // Transition block above this lane
      // NOTE: Odd value - 0.5mm adjustment
      const transitionOffset = laneOffset - (TRACK.LANE_SPACING / 2) - 0.5;
      this.generateTransitionBlock(group, path, transitionOffset);
    }
    
    // Generate borders
    if (path.addBorders) {
      this.generateBorders(group, path, totalLanes);
    }
    
    return group;
  }

  /**
   * Generate single segment (single encoded line or padding line)
   * Single segments have no transitions, no multiple lanes, no borders
   * @param {SVGGElement} group - Parent SVG group
   * @param {PathElement} path - Path element (isSingle must be true)
   */
  generateSingleSegment(group, path) {
    const arcLength = this.calculateArcLength(path);
    
    if (path.singleType === 'upper-padding' || path.singleType === 'lower-padding') {
      // Padding type - render 3 solid lines
      const isUpper = path.singleType === 'upper-padding';
      const edgeOffset = isUpper ? 1.6 : -1.6;
      const narrowOffset = isUpper ? -0.6 : 0.6;
      const outerOffset = isUpper ? -2.4 : 2.4;
      
      // Solid lines (no dash pattern)
      this.generateEncodedLine(group, path, edgeOffset, TRACK.LANE_WIDTH + 0.2, null);
      this.generateEncodedLine(group, path, narrowOffset, 0.4, null);
      this.generateEncodedLine(group, path, outerOffset, TRACK.LANE_WIDTH + 0.2, null);
    } else {
      // Encoded type - render single encoded lane
      // Lane line (solid - no transitions)
      this.generateEncodedLine(group, path, 0, TRACK.LANE_WIDTH, null);
      
      // Skip encoding layers in simple mode
      if (this.viewMode === 'simple') return;
      
      // Calculate layout
      const laneLayout = this.calculateOptimalLayout(path, arcLength);
      const tagArray = this.generateTagArray(
        laneLayout.locations,
        laneLayout.resetBlocksBetween,
        laneLayout.resetPadding,
        laneLayout.endResetPadding
      );
      
      // Lower low block (always on)
      this.generateEncodedLine(group, path, 1.6, 0.4,
        this.createFullPattern(tagArray, 'A', 127, laneLayout.startOffset, 1.0));
      
      // Segment ID high block
      const segmentIDValue = path.reversed ? 127 - path.segmentID : path.segmentID;
      this.generateEncodedLine(group, path, 1.6, TRACK.LANE_WIDTH,
        this.createFullPattern(tagArray, 'S', segmentIDValue, laneLayout.startOffset, 1.0));
      
      // Upper low block (always on)
      this.generateEncodedLine(group, path, -1.6, 0.4,
        this.createFullPattern(tagArray, 'A', 127, laneLayout.startOffset, 1.0));
      
      // Location ID high block
      this.generateEncodedLine(group, path, -1.6, TRACK.LANE_WIDTH,
        this.createFullPattern(tagArray, 'L', path.startLocationID, laneLayout.startOffset, 1.0));
      
      // Reset block
      this.generateEncodedLine(group, path, -1.9, 1.6,
        this.createFullPattern(tagArray, 'R', 0, laneLayout.startOffset, 1.0));
    }
  }

  /**
   * Generate data lane with encoding
   * @param {SVGGElement} group - Parent SVG group
   * @param {PathElement} path - Path element
   * @param {number} laneIndex - Lane index
   * @param {number} offset - Lane offset from centerline
   * @param {number} cumulativeLocationCount - Running location count
   * @returns {number} Number of locations in this lane
   */
  generateDataLane(group, path, laneIndex, offset, cumulativeLocationCount) {
    // Calculate arc lengths for inner/outer edges
    // NOTE: Odd value - 1.6mm is used for high block offset
    const innerEdgeArcLength = this.calculateOffsetArcLength(path, offset - 1.6);
    const outerEdgeArcLength = this.calculateOffsetArcLength(path, offset + 1.6);
    const laneArcLength = this.calculateOffsetArcLength(path, offset);
    
    const shorterLength = Math.min(innerEdgeArcLength, outerEdgeArcLength);
    const longerLength = Math.max(innerEdgeArcLength, outerEdgeArcLength);
    const lengthScale = shorterLength > 0 ? longerLength / shorterLength : 1.0;
    
    // DEBUG: Check for suspect values
    if (shorterLength <= 0) {
      console.error(`[TrackGenerator] ERROR: generateDataLane shorterLength is zero or negative (${shorterLength.toFixed(2)}mm). Lane ${laneIndex} will not render correctly.`);
    }
    if (lengthScale > 2.0) {
      console.warn(`[TrackGenerator] SUSPECT: generateDataLane lengthScale is very high (${lengthScale.toFixed(2)}). This indicates extreme curvature. Inner=${innerEdgeArcLength.toFixed(2)}mm, Outer=${outerEdgeArcLength.toFixed(2)}mm`);
    }
    
    // Calculate layout based on shorter edge
    const laneLayout = this.calculateOptimalLayout(path, shorterLength);
    const tagArray = this.generateTagArray(
      laneLayout.locations, 
      laneLayout.resetBlocksBetween, 
      laneLayout.resetPadding, 
      laneLayout.endResetPadding
    );
    
    // Use cumulative location count for location ID
    const locationID = cumulativeLocationCount;
    
    // Lane line with transition pattern
    const lanePattern = this.createTransitionPattern(laneArcLength, true);
    this.generateEncodedLine(group, path, offset, TRACK.LANE_WIDTH, lanePattern);
    
    // Skip encoding layers in simple mode
    if (this.viewMode === 'simple') return laneLayout.locations;
    
    const lowerIsLonger = outerEdgeArcLength > innerEdgeArcLength;
    const lowerScale = lowerIsLonger ? lengthScale : 1.0;
    const upperScale = lowerIsLonger ? 1.0 : lengthScale;
    
    // NOTE: Odd value - 1.6mm offset for data blocks
    // Lower low block (always on)
    this.generateEncodedLine(group, path, offset + 1.6, 0.4,
      this.createFullPattern(tagArray, 'A', 127, laneLayout.startOffset, lowerScale));
    
    // Segment ID high block
    const segmentIDValue = path.reversed ? 127 - path.segmentID : path.segmentID;
    this.generateEncodedLine(group, path, offset + 1.6, TRACK.LANE_WIDTH,
      this.createFullPattern(tagArray, 'S', segmentIDValue, laneLayout.startOffset, lowerScale));
    
    // NOTE: Odd value - 1.6mm offset for upper data blocks
    // Upper low block (always on)
    this.generateEncodedLine(group, path, offset - 1.6, 0.4,
      this.createFullPattern(tagArray, 'A', 127, laneLayout.startOffset, upperScale));
    
    // Location ID high block
    this.generateEncodedLine(group, path, offset - 1.6, TRACK.LANE_WIDTH,
      this.createFullPattern(tagArray, 'L', locationID, laneLayout.startOffset, upperScale));
    
    // NOTE: Odd value - 1.9mm offset for reset block (not 1.6)
    // Reset block
    this.generateEncodedLine(group, path, offset - 1.9, 1.6,
      this.createFullPattern(tagArray, 'R', 0, laneLayout.startOffset, upperScale));
    
    return laneLayout.locations;
  }

  /**
   * Generate padding lane (simpler pattern)
   * @param {SVGGElement} group - Parent SVG group
   * @param {PathElement} path - Path element
   * @param {number} laneIndex - Lane index
   * @param {number} offset - Lane offset
   */
  generatePaddingLane(group, path, laneIndex, offset) {
    const totalLanes = path.lanes + (path.paddingLanes * 2);
    const isUpperPadding = laneIndex > (totalLanes / 2);
    
    // NOTE: Odd values - various offsets for padding lane lines
    const edgeAOffset = isUpperPadding ? 1.6 : -1.6;
    const narrowOffset = isUpperPadding ? 0.25 : -0.25;
    const edgeBOffset = isUpperPadding ? -2.1 : 2.1;
    
    // Edge line A
    const edgeAArcLength = this.calculateOffsetArcLength(path, offset + edgeAOffset);
    this.generateEncodedLine(group, path, offset + edgeAOffset, TRACK.LANE_WIDTH + 0.2,
      this.createTransitionPattern(edgeAArcLength, true));
    
    // Narrow direction line
    const narrowArcLength = this.calculateOffsetArcLength(path, offset + narrowOffset);
    this.generateEncodedLine(group, path, offset + narrowOffset, 0.4,
      this.createTransitionPattern(narrowArcLength, true));
    
    // Edge line B
    const edgeBArcLength = this.calculateOffsetArcLength(path, offset + edgeBOffset);
    this.generateEncodedLine(group, path, offset + edgeBOffset, TRACK.LANE_WIDTH + 0.2,
      this.createTransitionPattern(edgeBArcLength, true));
  }

  /**
   * Generate transition block between lanes
   * @param {SVGGElement} group - Parent SVG group
   * @param {PathElement} path - Path element
   * @param {number} offset - Block offset
   */
  generateTransitionBlock(group, path, offset) {
    const arcLength = this.calculateOffsetArcLength(path, offset);
    this.generateEncodedLine(group, path, offset, TRACK.LANE_SPACING,
      this.createTransitionPattern(arcLength, false));
  }

  /**
   * Generate track borders
   * @param {SVGGElement} group - Parent SVG group
   * @param {PathElement} path - Path element
   * @param {number} totalLanes - Total lane count
   */
  generateBorders(group, path, totalLanes) {
    const topLaneOffset = this.calculateLaneOffset(0, totalLanes);
    const bottomLaneOffset = this.calculateLaneOffset(totalLanes - 1, totalLanes);
    
    // NOTE: Odd value - 4mm additional offset
    const borderPadding = (TRACK.LANE_SPACING / 2) + (TRACK.BORDER_WIDTH / 2) + 4;
    
    const topBorderOffset = topLaneOffset - borderPadding;
    const bottomBorderOffset = bottomLaneOffset + borderPadding;
    
    // Solid borders
    this.generateEncodedLine(group, path, topBorderOffset, TRACK.BORDER_WIDTH, null);
    this.generateEncodedLine(group, path, bottomBorderOffset, TRACK.BORDER_WIDTH, null);
  }

  /**
   * Generate encoded line along path
   * @param {SVGGElement} group - Parent SVG group
   * @param {PathElement} path - Path element
   * @param {number} offset - Perpendicular offset
   * @param {number} strokeWidth - Line thickness
   * @param {string|null} dashPattern - SVG stroke-dasharray or null for solid
   */
  generateEncodedLine(group, path, offset, strokeWidth, dashPattern) {
    const pathData = this.generateOffsetPath(path, offset);
    const line = document.createElementNS("http://www.w3.org/2000/svg", "path");
    line.setAttribute('d', pathData);
    line.setAttribute('stroke', '#000000');
    line.setAttribute('stroke-width', strokeWidth);
    line.setAttribute('fill', 'none');
    
    if (dashPattern) {
      line.setAttribute('stroke-dasharray', dashPattern);
    }
    
    group.appendChild(line);
  }

  // ============================================
  // Export Support
  // ============================================
  
  /**
   * Generate track SVG as a string for export
   * @param {PathElement} element - Path element 
   * @param {string} indent - Indentation string
   * @returns {string} SVG string
   */
  generateTrackSVGString(element, indent = '') {
    // Create a temporary wrapper with world coordinates
    const worldPoints = element.getWorldPoints();
    const pathWrapper = {
      curveType: element.curveType,
      points: worldPoints,
      segmentID: element.segmentID,
      reversed: element.reversed,
      locationsReversed: element.locationsReversed,
      lanes: element.lanes,
      paddingLanes: element.paddingLanes,
      resetPadding: element.resetPadding,
      addBorders: element.addBorders,
      isSingle: element.isSingle,
      singleType: element.singleType,
      startLocationID: element.startLocationID
    };
    
    // Generate track lanes as SVG elements
    const group = this.generateTrackLanes(pathWrapper);
    if (!group) {
      // Fallback to simple path
      const pathData = element.getPathData();
      if (!pathData) return '';
      return `${indent}<path d="${pathData}" stroke="#333333" stroke-width="1" fill="none"/>\n`;
    }
    
    // Serialize the SVG group to string
    const serializer = new XMLSerializer();
    let svgString = serializer.serializeToString(group);
    
    // Format with proper indentation
    svgString = svgString.replace(/></g, '>\n' + indent + '<');
    return indent + svgString + '\n';
  }

  // ============================================
  // View Mode
  // ============================================

  setViewMode(mode) {
    this.viewMode = mode;
    return this.viewMode;
  }
  
  getViewMode() {
    return this.viewMode;
  }
}

// Global instance
const trackGenerator = new TrackGenerator();
